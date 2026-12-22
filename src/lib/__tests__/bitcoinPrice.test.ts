import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cachedQuote, EXPIRE_MS, fetchBitcoinQuote, formatFiat, STALE_MS } from '../bitcoinPrice';

// Public CoinGecko snapshot, 2026-12-21 22:14:44 UTC.
const bitcoin = { usd: 44941, eur: 41985, gbp: 35185, jpy: 7264524, brl: 253617, cad: 64602, ron: 224652, last_updated_at: 1797891284 };
const request = vi.fn();
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: bitcoin.last_updated_at * 1000 });
  vi.stubGlobal('fetch', request.mockReset());
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('deduplicates requests, rejects partial results and expires the fallback snapshot', async () => {
  request.mockResolvedValueOnce(Response.json({ data: { currency: 'BTC', rates: { USD: bitcoin.usd } } }))
    .mockResolvedValueOnce(Response.json({ bitcoin }));
  const [first, second] = await Promise.all([fetchBitcoinQuote(), fetchBitcoinQuote()]);
  expect(first).toBe(second);
  expect(request).toHaveBeenCalledTimes(2);
  expect(first.source).toBe('CoinGecko');
  expect(first.rates.RON).toBe(bitcoin.ron);
  expect(cachedQuote()).toEqual(first);
  vi.advanceTimersByTime(EXPIRE_MS);
  expect(cachedQuote()).toBeNull();
});

it('bounds a stalled request and succeeds even if storage fails', async () => {
  request.mockImplementationOnce((_: string, { signal }: RequestInit) => new Promise((_, reject) => {
    signal?.addEventListener('abort', () => reject(new Error('timeout')));
  })).mockResolvedValueOnce(Response.json({ bitcoin }));
  vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  const result = fetchBitcoinQuote();
  await vi.advanceTimersByTimeAsync(5000);
  expect((await result).rates.GBP).toBe(bitcoin.gbp);
});

it('refuses old upstream data and corrupt storage', async () => {
  localStorage.setItem('katoa-btc-rates-v1', '{');
  expect(cachedQuote()).toBeNull();
  vi.advanceTimersByTime(STALE_MS);
  request.mockResolvedValueOnce(new Response(null, { status: 429 })).mockResolvedValueOnce(Response.json({ bitcoin }));
  await expect(fetchBitcoinQuote()).rejects.toThrow('Outdated');
  expect(cachedQuote()).toBeNull();
});

it('does not round a positive sub-cent amount to zero', () => {
  expect(formatFiat(bitcoin.usd / 100_000_000, 'USD', 'en-US')).toBe('<$0.01');
});
