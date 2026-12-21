export const SATS_PER_BTC = 100_000_000;
export const REFRESH_MS = 60_000;
export const STALE_MS = 2 * REFRESH_MS;
export const EXPIRE_MS = 60 * REFRESH_MS;
const CACHE_KEY = 'katoa-btc-rates-v1';

export const BTC_FIAT_LABELS = {
  USD: 'US Dollar', EUR: 'Euro', GBP: 'British Pound', JPY: 'Japanese Yen',
  BRL: 'Brazilian Real', CAD: 'Canadian Dollar', RON: 'Romanian Leu',
};
export type BtcFiatCurrency = keyof typeof BTC_FIAT_LABELS;
export const FIAT_CODES = Object.keys(BTC_FIAT_LABELS) as BtcFiatCurrency[];
type Rates = Record<BtcFiatCurrency, number>;
export interface BitcoinQuote {
  rates: Rates; // Fiat units per whole BTC, all from one provider response.
  timestamp: number;
  source: 'Coinbase' | 'CoinGecko';
}

function parseRates(raw: Record<string, unknown>, lowercase = false): Rates {
  const rates = {} as Rates;
  for (const code of FIAT_CODES) {
    const value = raw[lowercase ? code.toLowerCase() : code];
    const rate = typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value) ? Number(value) : value;
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) throw new Error(`Invalid ${code} rate`);
    rates[code] = rate;
  }
  return rates;
}

export function cachedQuote(): BitcoinQuote | null {
  try {
    const { timestamp, source, rates } = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') ?? {};
    const age = Date.now() - timestamp;
    if (!Number.isSafeInteger(timestamp) || age < 0 || age >= EXPIRE_MS) return null;
    if (source !== 'Coinbase' && source !== 'CoinGecko') return null;
    return { timestamp, source, rates: parseRates(rates) };
  } catch { return null; }
}

async function requestQuote(source: BitcoinQuote['source']): Promise<BitcoinQuote> {
  const coinbase = source === 'Coinbase';
  const url = coinbase ? 'https://api.coinbase.com/v2/exchange-rates?currency=BTC'
    : `https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=${FIAT_CODES.join(',').toLowerCase()}&include_last_updated_at=true`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(url, { signal: controller.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error(`${source} ${response.status}`);
    const body = await response.json();
    if (coinbase && body.data?.currency !== 'BTC') throw new Error('Unexpected base currency');
    const rates = parseRates(coinbase ? body.data.rates : body.bitcoin, !coinbase);
    const now = Date.now();
    // Coinbase does not supply a tick timestamp. Use receipt time, not a claimed trade time.
    const timestamp = coinbase ? now : body.bitcoin.last_updated_at * 1000;
    if (!Number.isSafeInteger(timestamp) || timestamp > now + REFRESH_MS || now - timestamp >= STALE_MS) {
      throw new Error('Outdated Bitcoin quote');
    }
    return { source, rates, timestamp: Math.min(now, timestamp) };
  } finally { clearTimeout(timer); }
}

let pending: Promise<BitcoinQuote> | undefined;
let latest: BitcoinQuote | undefined;
export function fetchBitcoinQuote(): Promise<BitcoinQuote> {
  return pending ??= requestQuote('Coinbase')
    .catch(() => requestQuote('CoinGecko'))
    .then(quote => {
      latest = quote;
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(quote)); } catch { /* Storage is optional. */ }
      return quote;
    })
    .finally(() => { pending = undefined; });
}

// Legacy numeric consumers cannot signal staleness. Never pass cached failures to them.
export async function getBitcoinPrice(): Promise<number> {
  try { return (await fetchBitcoinQuote()).rates.USD; } catch { return 0; }
}

export function formatFiat(amount: number, currency: BtcFiatCurrency, locale?: string): string {
  if (!Number.isFinite(amount)) return '—';
  const formatter = new Intl.NumberFormat(locale, { style: 'currency', currency });
  const minor = 10 ** -(formatter.resolvedOptions().maximumFractionDigits ?? 2);
  if (amount > 0 && amount < minor) return `<${formatter.format(minor)}`;
  return formatter.format(amount);
}

export function formatUsd(usd: number, currency: BtcFiatCurrency = 'USD'): string {
  const locale = typeof document === 'undefined' ? undefined : document.documentElement.lang || undefined;
  if (currency === 'USD') return formatFiat(usd, currency, locale);
  if (!latest || Date.now() - latest.timestamp >= STALE_MS) return '—';
  return formatFiat(usd / latest.rates.USD * latest.rates[currency], currency, locale);
}

// Estimates only: nearest whole sat, not a payment or settlement instruction.
export function usdToSats(usd: number, btcPrice: number): number {
  return btcPrice > 0 ? Math.round((usd / btcPrice) * SATS_PER_BTC) : 0;
}

export function satsToUsd(sats: number, btcPrice: number): number {
  return sats / SATS_PER_BTC * btcPrice;
}

export function formatSats(sats: number, locale?: string): string {
  return new Intl.NumberFormat(locale).format(sats);
}
