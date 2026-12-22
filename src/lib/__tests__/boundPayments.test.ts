import { webcrypto } from "node:crypto";
import { vi, beforeAll, afterAll } from "vitest";
beforeAll(() => { vi.stubGlobal("crypto", webcrypto); });
afterAll(() => { vi.unstubAllGlobals(); });
import { expect, it } from 'vitest';
import { btcpaySignature } from '../../../supabase/functions/_shared/settlement';
import { signedProof, chainProof } from '../../../supabase/functions/_shared/paymentProof';

const event = { type: 'InvoiceSettled', storeId: 'creator-store', invoiceId: 'inv', amount_sats: '21000' };
const key = 'offline-fixture';
async function verify(payload: unknown) {
  const raw = JSON.stringify(payload);
  return signedProof(raw, await btcpaySignature(key, raw), key);
}

it('authenticates the original body and takes evidence only from the provider', async () => {
  const raw = JSON.stringify(event);
  expect(await signedProof(raw + ' ', await btcpaySignature(key, raw), key)).toBeNull();
  expect(await verify({ ...event, metadata: { amount_sats: 1, txid: 'a'.repeat(64) } })).toEqual({
    rail: 'btcpay', destination: 'creator-store', reference: 'inv', sats: 21000, txid: null,
  });
});

it('refuses metadata-only, ambiguous, invalid or partial payments', async () => {
  for (const amount_sats of [undefined, 0, -1, 20999.99, '1e4', '21000.0', 2 ** 53]) {
    expect(await verify({ ...event, amount_sats, metadata: { amount_sats: 21000 } })).toBeNull();
  }
  for (const patch of [{ storeId: '' }, { invoiceId: null }, { type: 'InvoicePaymentSettled' },
    { invoiceStatus: 'New' }, { amountSats: 1 }, { txid: 'short' }]) {
    expect(await verify({ ...event, ...patch })).toBeNull();
  }
});

it('only accepts a single confirmed payment to the bound address inside its window', () => {
  const intent = { reference: 'order', destination: 'address', price_sats: 21000,
    created_at: new Date(100000).toISOString(), expires_at: new Date(300000).toISOString() };
  const tx = { txid: 'a'.repeat(64), status: { confirmed: true, block_time: 200, block_height: 9 },
    vout: [{ scriptpubkey_address: 'address', value: 21000 }] };
  expect(chainProof(intent, [tx], 10)).toMatchObject({ rail: 'onchain', confirmations: 2, sats: 21000, txid: tx.txid });
  expect(chainProof(intent, [tx], 9)).toBeNull();
  expect(chainProof(intent, [tx, tx], 10)).toBeNull();
  for (const block_time of [99, 300, NaN]) {
    expect(chainProof(intent, [{ ...tx, status: { ...tx.status, block_time } }], 10)).toBeNull();
  }
  for (const patch of [{ destination: 'other' }, { price_sats: 20999 }, { price_sats: 21001 }]) {
    expect(chainProof({ ...intent, ...patch }, [tx], 10)).toBeNull();
  }
});
