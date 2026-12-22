import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { SAMPLE_PROFILE } from '../lib/dashboardLinks';
import { useCurrency, CURRENCY_OPTIONS } from '../contexts/CurrencyContext';
import { languageNames, useLanguage, type Language } from '../contexts/LanguageContext';
import { PageMeta } from '../components/PageMeta';
import { Link } from '../components/Link';
import { DemoPreviewBadge } from '../components/DemoPreviewBadge';
import { collection } from '../data/demoFilms';
import { FilmCard, FilmShelf } from '../components/FilmRoom';
import { DemoCreator, DemoTips, demoAction } from '../components/DemoCreator';
import { hub } from '../i18n/demoHub';
import { filmLabels } from '../i18n/filmLabels';

const luna = collection[0];

export function DemoPage() {
  const [params] = useSearchParams();
  const { language } = useLanguage();
  const [, disclosure, all] = hub[language];
  const profile = params.get('creator') === luna.creator.username;
  const sample = profile ? luna : collection.find(item => item.slug === params.get('wishlist'));
  const title = profile ? '@luna_vip' : sample?.title ?? filmLabels[language][0];
  useEffect(() => { window.scrollTo(0, 0); }, [sample, profile]);
  return (
    <article className="lp-page" data-theme="dark" aria-labelledby="demo-hero-title">
      <PageMeta title={`${title} — KATOA Demo`} path="/demo" description={disclosure} />
      <span id="demo-hero-title" className="sr-only">{title} — KATOA Demo</span>
      <div className="max-w-6xl mx-auto px-4 pt-4 sm:pt-8 pb-28 text-white space-y-4 sm:space-y-8">
        <div className="flex flex-wrap gap-x-3 gap-y-1 items-center">
          <DemoPreviewBadge />
          <strong className="text-sm text-orange-200">{disclosure}</strong>
          {sample && <Link className="ml-auto py-3 underline" to="/demo">{all}</Link>}
        </div>
        {sample ? <DemoCreator key={`${sample.id}-${profile}`} sample={sample} profile={profile} /> : <DemoHub />}
      </div>
    </article>
  );
}

function DemoDashboardEntry() {
  const { user, loading, canUseDemoAuth, signInAsDemo, isDemoUser } = useAuth();
  const { language } = useLanguage();
  const [, , , openLabel, local, failed] = hub[language];
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'idle' | 'opening' | 'failed'>('idle');
  if (!/^\/demo\/?$/.test(pathname) || loading || !canUseDemoAuth || (user && !isDemoUser)) return null;
  async function open() {
    setStatus('opening');
    try {
      if (!isDemoUser) {
        const { error } = await signInAsDemo();
        if (error) throw error;
      }
      navigate('/dashboard');
    } catch { setStatus('failed'); }
  }
  return <div className="space-y-2">
    <button type="button" className={demoAction} disabled={status === 'opening'} onClick={open}>{openLabel}</button>
    <p className="text-sm text-gray-300">{local}</p>
    {status === 'failed' && <p role="alert">{failed}</p>}
  </div>;
}

function DemoHub() {
  const { language, setLanguage } = useLanguage();
  const [meet, , , , , , intro, profile, wishlist, more, currency, example, price, lang] = hub[language];
  const { displayCurrency, setDisplayCurrency, satsToDisplay, formatPerUnitBitcoinPrice } = useCurrency();
  const fiat = displayCurrency === 'BTC' || displayCurrency === 'SATS' ? 'USD' : displayCurrency;
  return <>
    <FilmShelf />
    <div className="grid md:grid-cols-2 items-center gap-6">
      <img loading="lazy" src="/reels/luna1.webp" alt="" className="rounded-3xl w-full aspect-video object-cover" />
      <div className="space-y-5">
        <h2 className="text-4xl font-black">{meet}</h2>
        <p className="text-gray-300">{intro}</p>
        <div className="flex flex-wrap gap-3">
          <Link to={SAMPLE_PROFILE} className={demoAction}>{profile}</Link>
          <Link to="/demo?wishlist=luna-exclusive-videos" className={demoAction}>{wishlist}</Link>
        </div>
        <DemoDashboardEntry />
      </div>
    </div>
    <h2 className="text-2xl font-bold">{more}</h2>
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {collection.filter(item=>item!==luna).map(item => <FilmCard key={item.slug} item={item} />)}
    </div>
    <div className="grid md:grid-cols-2 gap-6">
      <div className="space-y-3">
        <label className="flex flex-wrap gap-3 items-center">{currency}
          <select className="rounded-xl bg-zinc-800 p-3" value={displayCurrency} onChange={event => setDisplayCurrency(event.target.value as typeof displayCurrency)}>
            {CURRENCY_OPTIONS.map(({ code }) => <option key={code}>{code}</option>)}
          </select>
        </label>
        <p className="text-sm text-gray-300">{example}: {satsToDisplay(72500)} · {price}: {formatPerUnitBitcoinPrice(fiat)}</p>
        <label className="flex flex-wrap gap-3 items-center">{lang}
          <select className="rounded-xl bg-zinc-800 p-3" value={language} onChange={event => setLanguage(event.target.value as Language)}>
            {Object.entries(languageNames).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
          </select>
        </label>
      </div>
      <DemoTips />
    </div>
  </>;
}