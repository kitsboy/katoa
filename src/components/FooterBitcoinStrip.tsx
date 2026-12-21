import { RefreshCw, Zap } from 'lucide-react';
import { useCurrency } from '../contexts/CurrencyContext';
import { useLanguage } from '../contexts/LanguageContext';
import { SATS_PER_BTC } from '../lib/bitcoinPrice';
import { priceCopy } from '../i18n/priceCopy';

export function FooterBitcoinStrip() {
  const { language } = useLanguage();
  const { displayCurrency, quote, stale, refreshing, refresh, formatAmount } = useCurrency();
  const code = displayCurrency === 'SATS' || displayCurrency === 'BTC' ? 'USD' : displayCurrency;
  const copy = priceCopy[language];
  const status = stale ? copy.stale : refreshing ? copy.loading : quote ? copy.live : copy.unavailable;
  const updated = quote && new Date(quote.timestamp);

  return (
    <div className="border-y border-white/10 bg-white/5 text-sm text-[#c4b8d4]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 sm:px-6 lg:px-8">
        <div role="status" className="flex flex-wrap items-center gap-2">
          <Zap aria-hidden size={16} className="text-[#F7931A]" />
          <span>BTC/{code}</span>
          <strong className="font-mono text-white">{formatAmount(SATS_PER_BTC, code)}</strong>
          <span className={stale || !quote ? 'text-[#F7931A]' : 'text-[#14E6FF]'}>{status}</span>
        </div>
        {quote && updated && (
          <>
            <span className="tabular-nums">
              1 {code} ≈ {(SATS_PER_BTC / quote.rates[code]).toLocaleString(language, { maximumSignificantDigits: 4 })} sats
            </span>
            <span>{quote.source} · <time dateTime={updated.toISOString()}>{updated.toLocaleTimeString(language)}</time></span>
          </>
        )}
        <button type="button" disabled={refreshing} onClick={() => void refresh()}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-[#14E6FF] hover:bg-white/5 focus-visible:ring-2 disabled:text-[#c4b8d4] sm:ml-auto">
          <RefreshCw aria-hidden size={15} className={refreshing ? 'motion-safe:animate-spin' : ''} />
          {copy.refresh}
        </button>
      </div>
    </div>
  );
}
