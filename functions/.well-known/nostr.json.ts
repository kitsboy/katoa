import { verifyEvent, type Event } from 'nostr-tools/pure';
import {
  claimTemplate, isHexPubkey, isReservedNip05Name, isValidNip05Name,
  NIP05_RELAYS, officialRegistry, PLATFORM_KEY,
} from '../../src/lib/nip05Registry';

type Env = { NIP05_ENABLED?: string; SUPABASE_URL?: string; SUPABASE_SERVICE_ROLE_KEY?: string };
const empty = { names: {}, relays: {} };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: {
  'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
} });

function validProof(event: Event, name: string, owner: string) {
  if (!event || !isHexPubkey(event.pubkey) || event.pubkey === PLATFORM_KEY ||
      !isHexPubkey(event.id) || typeof event.sig !== 'string' || !/^[a-f0-9]{128}$/.test(event.sig)) return false;
  const expected = claimTemplate(name, owner, event.pubkey);
  if (!Number.isSafeInteger(event.created_at) || Math.abs(expected.created_at - event.created_at) > 60 ||
      event.kind !== expected.kind || event.content !== '' || JSON.stringify(event.tags) !== JSON.stringify(expected.tags)) return false;
  try { return verifyEvent(event); } catch { return false; }
}

export async function onRequest({ request, env }: { request: Request; env: Env }) {
  const url = new URL(request.url);
  const names = url.searchParams.getAll('name');
  const lookup = request.method === 'GET';
  if (lookup) {
    if (names.length > 1 || (names.length && !isValidNip05Name(names[0]))) return reply(empty, 400);
    if (!names.length || isReservedNip05Name(names[0])) return reply(officialRegistry());
  } else if (request.method !== 'POST') return reply(empty, 405);

  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const base = env.SUPABASE_URL?.replace(/\/$/, '');
  if (env.NIP05_ENABLED !== 'true' || !base?.startsWith('https://') || !key) return reply(empty, 503);
  const rpc = (fn: string, args: object) => fetch(`${base}/rest/v1/rpc/${fn}`, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  try {
    if (lookup) {
      const response = await rpc('resolve_nip05', { p_name: names[0] });
      if (!response.ok) return reply(empty, 503);
      const pk = await response.json();
      if (pk === null) {
        const available = reply(empty);
        available.headers.set('X-Katoa-Claims', 'enabled');
        return available;
      }
      if (!isHexPubkey(pk) || pk === PLATFORM_KEY) return reply(empty, 503);
      return reply({ names: { [names[0]]: pk }, relays: { [pk]: NIP05_RELAYS } });
    }
    if (url.origin !== 'https://katoa.org' || url.search) return reply(empty, 403);
    const authorization = request.headers.get('authorization');
    if (!authorization?.startsWith('Bearer ')) return reply(empty, 401);
    if (request.headers.get('content-type') !== 'application/json' || Number(request.headers.get('content-length')) > 4096) return reply(empty, 400);
    const body = await request.json().catch(() => null) as {name: string; event: Event} | null;
    if (!body || !isValidNip05Name(body.name) || isReservedNip05Name(body.name)) return reply(empty, 400);
    const auth = await fetch(`${base}/auth/v1/user`, {
      headers: { apikey: key, Authorization: authorization }, redirect: 'error', signal: AbortSignal.timeout(5000),
    });
    if (!auth.ok) return reply(empty, 401);
    const user = await auth.json() as { id?: string; is_anonymous?: boolean };
    if (!user.id || user.is_anonymous || !validProof(body.event, body.name, user.id)) return reply(empty, 403);
    const result = await rpc('claim_nip05', {
      p_owner: user.id, p_name: body.name, p_pubkey: body.event.pubkey, p_event: body.event.id,
    });
    if (!result.ok) return reply(empty, 503);
    return await result.json() === true ? reply({ accepted: true }) : reply(empty, 409);
  } catch { return reply(empty, 503); }
}
