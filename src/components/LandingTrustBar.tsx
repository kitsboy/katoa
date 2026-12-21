import { ArrowUpRight, Zap } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { Link } from './Link';

export function LandingTrustBar({ status }: { status: string }) {
  const { t } = useLanguage();
  return (
    <div className="lp-container edition-info">
      <Link href="/roadmap"><Zap size={18} aria-hidden />{status}<ArrowUpRight size={16} aria-hidden /></Link>
      <Link href="/pricing">{t('nav.route.pricing')}<ArrowUpRight size={16} aria-hidden /></Link>
      <Link href="/comparison">{t('home.cta.compare')}<ArrowUpRight size={16} aria-hidden /></Link>
    </div>
  );
}
