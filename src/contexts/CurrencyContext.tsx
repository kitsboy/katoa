import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { useLanguage } from './LanguageContext';
import { useBitcoinPrice } from '../hooks/useBitcoinPrice';
import { BtcFiatCurrency, BTC_FIAT_LABELS, formatFiat, formatSats, SATS_PER_BTC, usdToSats } from '../lib/bitcoinPrice';

export type DisplayCurrency = 'BTC' | 'SATS' | BtcFiatCurrency;

export const CURRENCY_OPTIONS: { code: DisplayCurrency; label: string; symbol: string }[] = [
  { code: 'SATS', label: 'Satoshis', symbol: '⚡' },
  { code: 'BTC', label: 'Bitcoin', symbol: '₿' },
  { code: 'USD', label: BTC_FIAT_LABELS.USD, symbol: '$' },
  { code: 'EUR', label: BTC_FIAT_LABELS.EUR, symbol: '€' },
  { code: 'GBP', label: BTC_FIAT_LABELS.GBP, symbol: '£' },
  { code: 'JPY', label: BTC_FIAT_LABELS.JPY, symbol: '¥' },
  { code: 'BRL', label: BTC_FIAT_LABELS.BRL, symbol: 'R$' },
  { code: 'CAD', label: BTC_FIAT_LABELS.CAD, symbol: 'CA$' },
  { code: 'RON', label: BTC_FIAT_LABELS.RON, symbol: 'lei' },
];

function initialCurrency(): DisplayCurrency {
  try {
    const saved = localStorage.getItem('katoa-currency');
    if (saved === 'RIA') return 'RON';
    return CURRENCY_OPTIONS.find(option => option.code === saved)?.code ?? 'SATS';
  } catch { return 'SATS'; }
}

function useCurrencyValue() {
  const { language } = useLanguage();
  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrency>(initialCurrency);
  const price = useBitcoinPrice();
  const { quote, stale } = price;
  useEffect(() => {
    try { localStorage.setItem('katoa-currency', displayCurrency); } catch { /* Session only. */ }
  }, [displayCurrency]);

  const btcPriceForCurrency = useCallback((currency: DisplayCurrency) => {
    if (currency === 'BTC') return 1;
    if (currency === 'SATS') return SATS_PER_BTC;
    return quote?.rates[currency] ?? 0;
  }, [quote]);

  const formatAmount = useCallback((sats: number, currency: DisplayCurrency) => {
    if (!Number.isSafeInteger(sats)) return '—';
    if (currency === 'SATS') return `${formatSats(sats, language)} sats`;
    const btc = sats / SATS_PER_BTC;
    if (currency === 'BTC') return `₿${btc.toLocaleString(language, { maximumFractionDigits: 8 })}`;
    if (!quote) return '—';
    return formatFiat(btc * quote.rates[currency], currency, language);
  }, [language, quote]);

  const formatPerUnitBitcoinPrice = useCallback((currency: DisplayCurrency) =>
    stale && currency !== 'BTC' && currency !== 'SATS' ? '—' : formatAmount(SATS_PER_BTC, currency), [formatAmount, stale]);

  const satsToDisplay = useCallback((sats: number) => {
    const currency = (stale || !quote) && displayCurrency !== 'BTC' ? 'SATS' : displayCurrency;
    return formatAmount(sats, currency);
  }, [displayCurrency, formatAmount, quote, stale]);

  const fiatToSats = useCallback((amount: number, currency: DisplayCurrency) => {
    if (!Number.isFinite(amount)) return null;
    if (currency !== 'BTC' && currency !== 'SATS' && (!quote || stale)) return null;
    const sats = currency === 'SATS' ? Math.round(amount) : usdToSats(amount, btcPriceForCurrency(currency));
    return Number.isSafeInteger(sats) ? sats : null;
  }, [btcPriceForCurrency, quote, stale]);

  return { ...price, displayCurrency, setDisplayCurrency, btcUsdPrice: quote?.rates.USD ?? 0,
    btcPriceForCurrency, formatPerUnitBitcoinPrice, satsToDisplay, fiatToSats, formatAmount };
}

const CurrencyContext = createContext<ReturnType<typeof useCurrencyValue> | undefined>(undefined);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const value = useCurrencyValue();
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error('useCurrency must be used within CurrencyProvider');
  return ctx;
}
