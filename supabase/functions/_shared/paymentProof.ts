import { asRecord, btcpaySignature, normalizeTxid, timingSafeEqual } from './settlement.ts';
import { DUST_SATS, REQUIRED_CONFIRMATIONS } from './onchain.ts';

// This adapter accepts explicit settled sats only. Standard callbacks without
// an amount require an authenticated invoice lookup; never substitute metadata.
function sats(value: unknown) {
  const n = typeof value === 'string' && /^[1-9]\d{0,15}$/.test(value) ? Number(value) : value;
  return typeof n === 'number' && Number.isSafeInteger(n) && n > 0 && n <= 2100000000000000 ? n : null;
}

function identifier(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

export async function signedProof(raw: string, signature: string, secret: string) {
  if (!secret.trim() || !timingSafeEqual(signature, await btcpaySignature(secret, raw))) return null;
  let event;
  try { event = asRecord(JSON.parse(raw)); } catch { return null; }
  if (event.type !== 'InvoiceSettled' || ('invoiceStatus' in event && event.invoiceStatus !== 'Settled') ||
      !identifier(event.storeId) || !identifier(event.invoiceId)) return null;
  const amount = sats('amount_sats' in event ? event.amount_sats : event.amountSats);
  if (!amount || ('amountSats' in event && sats(event.amountSats) !== amount)) return null;
  const txid = normalizeTxid(event.txid);
  if (event.txid != null && !txid) return null;
  return { rail: 'btcpay', destination: event.storeId, reference: event.invoiceId, sats: amount, txid };
}

export interface ChainIntent {
  reference: string;
  destination: string;
  price_sats: number;
  created_at: string;
  expires_at: string;
}

// Only service-reserved, single-use receive addresses are eligible. Never
// assign an output by price alone, including when a creator has just one fan.
export function chainProof(intent: ChainIntent, transactions: unknown, tip: number) {
  if (!Array.isArray(transactions) || transactions.length !== 1 || !Number.isSafeInteger(tip)) return null;
  const tx = asRecord(transactions[0]);
  const txid = normalizeTxid(tx.txid);
  const { confirmed, block_height: height, block_time: time } = asRecord(tx.status);
  if (!txid || confirmed !== true || typeof height !== 'number' || !Number.isSafeInteger(height) || height < 1 ||
      typeof time !== 'number' || !Number.isSafeInteger(time) ||
      !(Date.parse(intent.created_at) <= time * 1000 && time * 1000 < Date.parse(intent.expires_at))) return null;
  const confirmations = tip - height + 1;
  if (confirmations < REQUIRED_CONFIRMATIONS || !Array.isArray(tx.vout)) return null;
  const outputs = tx.vout.map(asRecord).filter(o => o.scriptpubkey_address === intent.destination);
  if (outputs.length !== 1 || outputs[0].value !== intent.price_sats || !sats(intent.price_sats) ||
      intent.price_sats < DUST_SATS) return null;
  return { rail: 'onchain', destination: intent.destination, reference: intent.reference,
    sats: intent.price_sats, txid, confirmations, seen_at: new Date(time * 1000).toISOString() };
}
