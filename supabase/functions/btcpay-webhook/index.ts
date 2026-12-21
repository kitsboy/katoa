import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { signedProof } from '../_shared/paymentProof.ts';

serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  const secret = Deno.env.get('BTCPAY_WEBHOOK_SECRET')?.trim();
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (Deno.env.get('KATOA_SETTLEMENT_ENABLED') !== 'true' || !secret || !url || !key) {
    return new Response('unavailable', { status: 503 });
  }
  let raw: string;
  try {
    // Reject malformed UTF-8 and preserve a BOM rather than authenticating
    // a different byte sequence after decoding and re-encoding.
    raw = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await req.arrayBuffer());
  } catch { return new Response('invalid encoding', { status: 400 }); }
  const context = await signedProof(raw, req.headers.get('btcpay-sig') ?? '', secret);
  if (!context) return new Response('invalid or unsupported proof', { status: 401 });

  const db = createClient(url, key);
  const patch: Record<string, unknown> = { rail: context.rail, reference: context.reference,
    destination: context.destination, sats: context.sats };
  if (context.txid) patch.txid = context.txid;
  // The RPC locks the bound order, checks price and destination, then applies
  // the entitlement or recompute_funding_totals in the same transaction.
  const { data, error } = await db.rpc('settle_bound_payment', { proof: patch });
  if (error) return new Response('settlement unavailable', { status: 503 });
  if (data === 'duplicate') return Response.json({ updated: false, idempotent: true });
  if (data !== 'settled') return new Response('unmatched proof', { status: 422 });

  // Report the persisted entitlement, never the kind claimed in metadata.
  const [activatePpv, subscriptionActivation] = await Promise.all([
    db.from("post_unlocks").select('status').eq('invoice_id', context.reference).maybeSingle(),
    db.from("subscriptions").select('status').eq('invoice_id', context.reference).maybeSingle(),
  ]);
  const entitlement = activatePpv.data?.status === 'active' ? 'ppv'
    : subscriptionActivation.data?.status === 'active' ? 'subscription' : null;
  return Response.json({ updated: true, entitlement });
});
