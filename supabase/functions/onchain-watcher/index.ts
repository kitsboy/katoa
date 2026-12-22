import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { timingSafeEqual } from '../_shared/settlement.ts';
import { chainProof, type ChainIntent } from '../_shared/paymentProof.ts';

serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  const secret = Deno.env.get('WATCHER_SECRET')?.trim();
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const base = Deno.env.get('MEMPOOL_API_BASE')?.replace(/\/$/, '');
  if (Deno.env.get('KATOA_SETTLEMENT_ENABLED') !== 'true' || !secret || !url || !key || !base?.startsWith('https://')) {
    return new Response('unavailable', { status: 503 });
  }
  if (!timingSafeEqual(req.headers.get('x-watcher-secret') ?? '', secret)) {
    return new Response('unauthorized', { status: 401 });
  }
  const db = createClient(url, key);
  const { data, error } = await db.from('bound_payments')
    .select('reference,destination,price_sats,created_at,expires_at,creator_destinations!inner(enabled,verified)')
    .eq('creator_destinations.enabled', true).eq('creator_destinations.verified', true)
    .eq('rail', 'onchain').is('settled_at', null).gt('expires_at', new Date().toISOString())
    .order('reference').limit(25);
  if (error) return new Response('orders unavailable', { status: 503 });
  const orders = (data ?? []) as ChainIntent[];
  if (!orders.length) return Response.json({ settled: 0 });
  const get = async (path: string) => {
    const res = await fetch(base + path, { redirect: 'error', signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error('explorer unavailable');
    return res;
  };
  let tip: number;
  try {
    tip = Number(await (await get('/blocks/tip/height')).text());
    if (!Number.isSafeInteger(tip) || tip < 1) throw new Error('invalid height');
  } catch { return new Response('tip unavailable', { status: 503 }); }
  let settled = 0;
  let errors = 0;
  for (const order of orders) {
    try {
      const txs = await (await get(`/address/${encodeURIComponent(order.destination)}/txs`)).json();
      const proof = chainProof(order, txs, tip);
      if (!proof) continue;
      const result = await db.rpc('settle_bound_payment', { proof });
      if (result.error || !['settled', 'duplicate'].includes(result.data)) errors++;
      else if (result.data === 'settled') settled++;
    } catch { errors++; }
  }
  return Response.json({ settled, errors }, { status: errors ? 503 : 200 });
});
