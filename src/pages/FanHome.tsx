import { Compass, LayoutDashboard, MessageCircle, Radio, Receipt, Users } from 'lucide-react';
import { Link } from '../components/Link';
import { PageMeta } from '../components/PageMeta';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { fanCopy } from '../i18n/fanCopy';
import { type Creator, loadFeed, loadInvoices, loadMemberships, useFanRead } from './fanData';
import { CreatorName, PostCard, ReadStatus } from './FanCards';
import './fan.css';

function ExploreLink() {
  const { language } = useLanguage();
  return <Link href="/explore" className="fan-action fan-action-primary"><Compass size={18} />{fanCopy[language].explore}</Link>;
}

function Feed({ creators }: { creators: Creator[] }) {
  const { language } = useLanguage();
  const result = useFanRead(loadFeed, creators);
  if (!result.data) return <ReadStatus {...result} />;
  if (!result.data.length) return <p className="text-[#c4b8d4]">{fanCopy[language].waiting}</p>;
  return result.data.map(entry => <PostCard key={entry.post.id} entry={entry} />);
}

function Invoices({ userId }: { userId: string }) {
  const { language } = useLanguage();
  const result = useFanRead(loadInvoices, userId);
  if (result.data?.length === 0) return null;
  return (
    <section className="mt-8">
      <h2 className="flex items-center gap-2 font-bold text-lg"><Receipt className="text-bitcoin-orange-500" size={19} />{fanCopy[language].invoices}</h2>
      {!result.data ? <ReadStatus {...result} /> : (
        <ul className="divide-y divide-white/10 mt-2">
          {result.data.map(invoice => (
            <li key={invoice.invoice_id} className="py-3 text-sm">
              <div className="flex justify-between gap-2 flex-wrap">
                <time dateTime={invoice.created_at}>{new Date(invoice.created_at).toLocaleDateString(language)}</time>
                <strong className="text-bitcoin-orange-500 tabular-nums">{invoice.price_sats.toLocaleString(language)} sats</strong>
              </div>
              <code className="text-xs text-[#c4b8d4]">{invoice.invoice_id}</code>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Library({ userId }: { userId: string }) {
  const { language } = useLanguage();
  const copy = fanCopy[language];
  const memberships = useFanRead(loadMemberships, userId);
  const creators = memberships.data;
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
      <section className="min-w-0 flex flex-col gap-5">
        <h2 className="font-display text-2xl font-bold">{copy.feed}</h2>
        {!creators ? <ReadStatus {...memberships} /> : creators.length ? <Feed creators={creators} /> : (
          <div className="fan-card flex flex-col items-start gap-5 p-7 sm:p-10">
            <Radio size={36} className="text-katoa-violet" />
            <p className="text-xl sm:text-2xl font-display font-semibold max-w-sm">{copy.start}</p>
            <ExploreLink />
          </div>
        )}
      </section>
      <aside className="min-w-0">
        {!!creators?.length && (
          <section>
            <h2 className="flex gap-2 items-center text-lg font-bold"><Users size={19} className="text-katoa-violet" />{copy.subs}</h2>
            <ul className="divide-y divide-white/10 my-3">
              {creators.map(creator => (
                <li key={creator.id}><Link className="flex py-3" href={`/u/${encodeURIComponent(creator.username)}`}><CreatorName creator={creator} /></Link></li>
              ))}
            </ul>
            <ExploreLink />
          </section>
        )}
        <Invoices userId={userId} />
      </aside>
    </div>
  );
}

export default function FanHome() {
  const { user, profile, isDemoUser } = useAuth();
  const { t, language } = useLanguage();
  const copy = fanCopy[language];
  if (!user) return null;
  return (
    <article className="fan-shell" aria-labelledby="fan-heading">
      <PageMeta title={copy.home} description={copy.feed} path="/" noindex />
      <header className="flex flex-wrap justify-between items-center gap-5 border-b border-white/10 pb-6 mb-8">
        <div className="min-w-0">
          {profile?.id === user.id && <p className="text-violet-300 font-semibold mb-1">@{profile.username}</p>}
          <h1 id="fan-heading" className="font-display font-bold text-4xl sm:text-5xl tracking-tight">{copy.home}</h1>
        </div>
        <div className="flex gap-3 flex-wrap">
          <Link href="/messages" className="fan-action"><MessageCircle size={18} />{t('nav.messages')}</Link>
          <Link href="/dashboard" className="fan-action"><LayoutDashboard size={18} />{t('dashboard.title')}</Link>
        </div>
      </header>
      {isDemoUser || !isSupabaseConfigured() ? (
        <section className="fan-card p-6 space-y-4">
          <p>{copy.offline}</p>
          <Link className="fan-action" href="/demo">{copy.demo}</Link>
        </section>
      ) : <Library key={user.id} userId={user.id} />}
    </article>
  );
}
