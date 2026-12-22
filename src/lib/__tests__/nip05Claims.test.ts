import { afterEach, expect, it, vi } from 'vitest';
import { onRequest } from '../../../functions/.well-known/nostr.json.ts';
import * as nostr from 'nostr-tools/pure';
import { buildNip05Registry, claimTemplate, officialRegistry } from '../nip05Registry';
import baseline from '../../../public/.well-known/nostr.json';

vi.mock('nostr-tools/pure', async (load) => {
  const real = await load<typeof import('nostr-tools/pure')>();
  return { verifyEvent: vi.fn(real.verifyEvent) };
});

const env = { NIP05_ENABLED: 'true', SUPABASE_URL: 'https://db.invalid', SUPABASE_SERVICE_ROLE_KEY: 'fixture' };
const endpoint = 'https://katoa.org/.well-known/nostr.json';
const key = 'a'.repeat(64);
const uid = '11111111-1111-4111-8111-111111111111';
const get = (query: string, bindings: Partial<typeof env> = env) =>
  onRequest({ request: new Request(endpoint + query), env: bindings });
const post = (event: unknown) => onRequest({ env, request: new Request(endpoint, {
  method: 'POST', headers: { Authorization: 'Bearer fixture', 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'alice', event }),
}) });
afterEach(() => { vi.unstubAllGlobals(); vi.resetAllMocks(); });

it('never promotes a raw profile to a static identity', () => {
  const row = { username: 'alice', nostr_pubkey: key, nostr_pubkey_verified: true };
  expect(buildNip05Registry(officialRegistry(), [row]).registry).toEqual(baseline);
});

it('binds a verified proof to the authenticated owner and propagates claim conflicts', async () => {
  const verify = vi.mocked(nostr.verifyEvent).mockReturnValueOnce(true).mockReturnValueOnce(true);
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({id: uid})).mockResolvedValueOnce(Response.json(true))
    .mockResolvedValueOnce(Response.json({id: uid})).mockResolvedValueOnce(Response.json(false));
  vi.stubGlobal('fetch', fetch);
  const event = { ...claimTemplate('alice', uid, key), id: key, sig: 'b'.repeat(128) };
  expect((await post(event)).status).toBe(200);
  expect(verify).toHaveBeenCalledWith(event);
  expect(fetch.mock.calls[1][0]).toMatch(/rpc\/claim_nip05$/);
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({p_name:'alice', p_owner:uid, p_event:key, p_pubkey:key});
  expect((await post(event)).status).toBe(409);
});

it('keeps both official names and relay hints without a database', async () => {
  expect(officialRegistry()).toEqual(baseline);
  for (const query of ['', '?name=_', '?name=katoa']) {
    const response = await get(query, {});
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(await response.json()).toEqual(baseline);
  }
});

it('rejects ambiguous and invalid lookups, and fails closed when disabled', async () => {
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  for (const q of ['?name=alice&name=bob', '?name=Alice', '?name=__proto__', '?name=alice@x']) {
    expect((await get(q)).status).toBe(400);
  }
  expect((await get('?name=alice', {})).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});

it('resolves only the requested verified record and never leaks private fields', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(key)).mockResolvedValueOnce(Response.json(null))
    .mockResolvedValueOnce(Response.json({ nostr_pubkey: key }));
  vi.stubGlobal('fetch', fetch);
  expect(await (await get('?name=alice')).json()).toEqual({names: {alice:key}, relays:{[key]:Object.values(baseline.relays)[0]}});
  expect(fetch.mock.calls[0][0]).toMatch(/rpc\/resolve_nip05$/);
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({p_name:'alice'});
  expect(await (await get('?name=alice')).json()).toEqual({ names:{}, relays:{} });
  expect((await get('?name=alice')).status).toBe(503);
});

it('does not write forged, stale or cross-account proofs', async () => {
  const fetch = vi.fn(async () => Response.json({ id: uid })); vi.stubGlobal('fetch', fetch);
  const event = { ...claimTemplate('alice', uid, key), id: key, sig: 'b'.repeat(128) };
  for (const e of [event, {...event, created_at: 1}, {...event, ...claimTemplate('alice','other',key)}]) {
    expect((await post(e)).status).toBe(403);
  }
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(fetch).toHaveBeenCalledWith('https://db.invalid/auth/v1/user', expect.anything());
});
