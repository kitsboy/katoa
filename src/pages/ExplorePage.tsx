import { lazy, Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Compass, MapPin, Search } from 'lucide-react';
import { FavoritesExport } from '../components/FavoritesExport';
import { getStorage, STORAGE_KEYS } from '../lib/storage';
import { Link } from '../components/Link';
import { PageMeta } from '../components/PageMeta';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { fanCopy } from '../i18n/fanCopy';
import { discover, loadDiscovery, useFanRead } from './fanData';
import { ReadStatus, PostCard } from './FanCards';
import './fan.css';

const ExploreMap = lazy(() => import('./ExploreMap'));
const pageSize = 12;

function Discovery() {
  const { language, t } = useLanguage();
  const { user } = useAuth();
  const copy = fanCopy[language];
  const [params, setParams] = useSearchParams();
  const query = params.get('search') ?? '';
  const [limit, setLimit] = useState(pageSize);
  const videos = params.get('videos') === '1';
  const result = useFanRead(loadDiscovery, videos);
  const entries = useMemo(() => discover(result.data ?? [], query), [result.data, query]);
  function search(value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set('search', value);
    else next.delete('search');
    setParams(next, { replace: true, preventScrollReset: true });
    setLimit(pageSize);
  }
  if (!result.data) return <ReadStatus {...result} />;
  if (!result.data.length) return (
    <section className="fan-card text-center px-5 py-12">
      <Compass className="mx-auto mb-4 text-katoa-violet" size={36} />
      <h2 className="font-display font-bold text-2xl">{copy.empty}</h2>
      <p className="mt-2 mb-6 text-[#c4b8d4]">{copy.publish}</p>
      <Link className="fan-action fan-action-primary" href={user ? '/dashboard' : '/auth'}>
        {user ? t('dashboard.title') : t('nav.getStarted')}
      </Link>
    </section>
  );
  return (
    <section className="space-y-6">
      <div className="flex items-center gap-2">
        <label className="relative flex-1 min-w-0">
          <Search size={19} className="absolute left-4 top-4 text-katoa-violet" aria-hidden="true" />
          <input type="search" value={query} onChange={e => search(e.target.value)} aria-label={copy.search}
            placeholder={copy.search} className="w-full h-[52px] pl-12 pr-4 rounded-2xl bg-white/5 border border-white/20 text-base text-white placeholder:text-[#c4b8d4]" />
        </label>
        {query && <button onClick={() => search('')} className="fan-action">{t('explore.clear')}</button>}
      </div>
      {!entries.length && <p role="status" className="py-6 text-[#c4b8d4]">{copy.matches}</p>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {entries.slice(0, limit).map(entry => <PostCard key={entry.creator.id} entry={entry} preview />)}
      </div>
      {entries.length > limit && <button className="fan-action" onClick={() => setLimit(n => n + pageSize)}>{t('explore.loadMore')}</button>}
    </section>
  );
}

export function ExplorePage() {
  const { language, t } = useLanguage();
  const copy = fanCopy[language];
  const [params, setParams] = useSearchParams();
  const map = ['1', 'true'].includes(params.get('map') ?? '');
  const live = isSupabaseConfigured();
  function toggleMap() {
    const next = new URLSearchParams(params);
    if (map) next.delete('map');
    else next.set('map', '1');
    setParams(next);
  }
  return (
    <article aria-labelledby="explore-heading" className="fan-shell space-y-7">
      <PageMeta title={copy.explore} description={copy.intro} path="/explore" />
      <header className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 id="explore-heading" className="text-4xl sm:text-5xl font-bold font-display tracking-tight">{copy.explore}</h1>
          <p className="mt-3 text-[#c4b8d4] text-lg">{copy.intro}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="fan-action aria-pressed:border-violet-300 aria-pressed:bg-violet-400/20" aria-pressed={params.get('videos') === '1'} onClick={() => {
            const next = new URLSearchParams(params);
            if (next.get('videos') === '1') next.delete('videos'); else next.set('videos', '1');
            setParams(next);
          }}>{t('footer.videoCreators')}</button>
          <button className="fan-action" aria-pressed={map} onClick={toggleMap}><MapPin size={18} />{t('explore.map')}</button>
        </div>
      </header>
      {map && <Suspense fallback={<p role="status">{t('explore.loadingMap')}</p>}><ExploreMap /></Suspense>}
      {getStorage<string[]>(STORAGE_KEYS.exploreFavorites, []).length > 0 && <FavoritesExport />}
      {live ? <Discovery /> : (
        <section className="fan-card p-8 text-center space-y-5">
          <Compass className="mx-auto text-katoa-violet" size={36} />
          <p>{copy.offline}</p>
          <Link className="fan-action" href="/demo">{copy.demo}</Link>
        </section>
      )}
    </article>
  );
}
