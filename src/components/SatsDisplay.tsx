import { memo } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useCurrency } from '../contexts/CurrencyContext';
import { BTC_FIAT_LABELS, BtcFiatCurrency, formatFiat } from '../lib/bitcoinPrice';
import { priceCopy } from '../i18n/priceCopy';

interface SatsDisplayProps {
  sats: number;
  showBtc?: boolean;
  showFiat?: boolean;
  fiatAmount?: number;
  fiatCurrency?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const SatsDisplay = memo(function SatsDisplay({
  sats, showBtc = true, showFiat, fiatAmount, fiatCurrency, size = 'md', className = '',
}: SatsDisplayProps) {
  const { language } = useLanguage();
  const { displayCurrency, formatAmount, stale, loading, quote } = useCurrency();
  const selectedFiat = displayCurrency !== 'SATS' && displayCurrency !== 'BTC';
  const currency = fiatCurrency === 'RIA' ? 'RON' : fiatCurrency ?? (fiatAmount === undefined && selectedFiat ? displayCurrency : 'USD');
  const copy = priceCopy[language];
  const sizes = { sm: 'text-sm', md: 'text-lg', lg: 'text-2xl' };
  const secondary = { sm: 'text-xs', md: 'text-sm', lg: 'text-base' }[size];
  const primary = displayCurrency === 'BTC' && showBtc ? 'BTC' : 'SATS';

  function fiatLabel() {
    if (!Object.prototype.hasOwnProperty.call(BTC_FIAT_LABELS, currency)) return copy.unavailable;
    const code = currency as BtcFiatCurrency;
    if (fiatAmount !== undefined) return `≈ ${formatFiat(fiatAmount, code, language)}`;
    if (!quote) return loading ? copy.loading : copy.unavailable;
    return `≈ ${formatAmount(sats, code)}${stale ? ` · ${copy.stale}` : ''}`;
  }

  return (
    <div className={`flex flex-col font-mono tabular-nums ${className}`}>
      <span className={`${sizes[size]} font-bold text-white`}>{formatAmount(sats, primary)}</span>
      {showBtc && (
        <span className={`${secondary} text-[#c4b8d4]`}>{formatAmount(sats, primary === 'BTC' ? 'SATS' : 'BTC')}</span>
      )}
      {(showFiat ?? selectedFiat) && <span className={`${secondary} text-[#F7931A]`}>{fiatLabel()}</span>}
    </div>
  );
});
