import { ChevronDown, Coins } from 'lucide-react';
import { useCurrency, CURRENCY_OPTIONS, DisplayCurrency } from '../contexts/CurrencyContext';
import { useLanguage } from '../contexts/LanguageContext';

export function CurrencySelector({ compact = false }: { compact?: boolean }) {
  const { displayCurrency, setDisplayCurrency } = useCurrency();
  const { language, t } = useLanguage();
  const names = new Intl.DisplayNames(language, { type: 'currency' });
  return (
    <label className={`relative inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm text-white hover:text-[#14E6FF] focus-within:ring-2 focus-within:ring-[#14E6FF] ${
      compact ? 'px-2' : 'border border-white/10 bg-white/5 px-3'
    }`}>
      <Coins aria-hidden size={16} className="text-[#F7931A]" />
      <span aria-hidden className="font-mono font-semibold">{displayCurrency}</span>
      <ChevronDown aria-hidden size={14} />
      <select
        aria-label={t('nav.currency')}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        value={displayCurrency}
        onChange={event => setDisplayCurrency(event.target.value as DisplayCurrency)}
      >
        {CURRENCY_OPTIONS.map(({ code, label }) => (
          <option key={code} value={code} className="bg-[#160e24] text-white">
            {code} · {code === 'BTC' || code === 'SATS' ? label : names.of(code)}
          </option>
        ))}
      </select>
    </label>
  );
}
