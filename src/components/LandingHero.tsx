import { ArrowRight, ArrowUpRight, AudioLines } from 'lucide-react';
import { Link } from './Link';
import { isSupabaseConfigured } from '../lib/supabase';
import { useLanguage } from '../contexts/LanguageContext';

interface HeroCopy {
  intro: string;
  accent: string;
  lead: string;
  create: string;
  album: string;
}

export function LandingHero({ copy }: { copy: HeroCopy }) {
  const { t } = useLanguage();
  return (
    <section className="edition-cover" aria-labelledby="edition-title">
      <div className="lp-hero-gradient" aria-hidden="true" />
      <div className="lp-container edition-layout">
        <div>
          <p className="lp-eyebrow">Bitcoin / {t('nav.route.wishlist')}</p>
          <h1 id="edition-title">{copy.intro}{' '}<em className="lp-headline-accent">{copy.accent}</em></h1>
          <p className="lp-lead">{copy.lead}</p>
          <div className="edition-actions">
            <Link href={isSupabaseConfigured() ? '/dashboard' : '/demo?creator=luna_vip'} className="edition-primary">{copy.create}<ArrowRight size={18} aria-hidden /></Link>
            <Link href="/explore">{t('nav.route.explore')}</Link>
          </div>
        </div>
        <Link className="edition-record" href="/demo?wishlist=paul-first-ep">
          <span className="edition-vinyl" aria-hidden />
          <span className="edition-sleeve">
            <img src="/images/mock/pexels-5e89e84d08.jpeg" width="1206" height="750" loading="eager" alt="" />
            <small><AudioLines size={18} aria-hidden />{t('demo.badge')} / Nashville</small>
            <strong>{copy.album}</strong>
            <span>@paul_music <ArrowUpRight size={22} aria-hidden /></span>
          </span>
        </Link>
      </div>
    </section>
  );
}
