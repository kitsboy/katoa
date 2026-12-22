import { useId, useState } from 'react';
import { Heart, Lock } from 'lucide-react';
import { useCurrency } from '../contexts/CurrencyContext';
import { useLanguage } from '../contexts/LanguageContext';
import { mockCreatorPosts, type CreatorPost } from '../data/mockCreatorPosts';
import { collection, type Edition } from '../data/demoFilms';
import { FilmRoom, DemoPrice } from './FilmRoom';
import { filmLabels } from '../i18n/filmLabels';
import { demoCreator } from '../i18n/demoCreator';
import { Link } from './Link';

// Local state only: production engagement, checkout and subscription components
// can contact a configured backend even when displaying sample posts.
type Sample = Edition;
const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-300';
export const demoAction = `${focus} inline-flex items-center justify-center text-center min-h-12 max-w-full touch-manipulation select-none px-4 py-2 rounded-xl border border-orange-300/40 bg-orange-300/10 text-orange-100 font-bold [overflow-wrap:anywhere] [@media(hover:hover)]:hover:bg-orange-300/20 active:bg-orange-300/30 aria-pressed:bg-orange-200 aria-pressed:text-stone-950 disabled:opacity-70`;
const field = `${focus} block w-full rounded-xl border border-white/20 bg-black/40 p-3 min-h-12 mt-2 text-base text-white`;
const card = 'min-w-0 rounded-2xl border border-white/15 bg-white/5 p-4 sm:p-5 space-y-3 [overflow-wrap:anywhere]';
const tiers = ['supporter', 'patron', 'champion'] as const;
const tabs = ['story', 'media', 'goals', 'updates', 'proof'] as const;

export function DemoTips() {
  const { language } = useLanguage();
  const t = demoCreator[language];
  const { satsToDisplay } = useCurrency();
  const [amount, setAmount] = useState(0);
  return <section className={card}>
    <h2 className="text-lg font-bold">{t.tips}</h2>
    <div className="flex flex-wrap gap-2">
      {[21000, 50000, 100000].map(sats => <button type="button" key={sats} className={`${demoAction} grow tabular-nums`} aria-pressed={amount === sats} onClick={() => setAmount(sats)}>
        {language === 'en' ? `${sats / 1000}k` : sats.toLocaleString(language)}
      </button>)}
    </div>
    <label className="block text-sm text-gray-300">{t.custom}
      <input type="number" min="1" step="1" inputMode="numeric" className={field} value={amount || ''}
        onChange={event => {
          const sats = event.target.valueAsNumber;
          setAmount(Number.isSafeInteger(sats) && sats > 0 ? sats : 0);
        }} />
    </label>
    <p role="status" className="text-sm text-gray-300">{amount ? t.tip(satsToDisplay(amount)) : t.choose}</p>
  </section>;
}

function MessagePreview() {
  const t = demoCreator[useLanguage().language];
  const [draft, setDraft] = useState('');
  const [preview, setPreview] = useState('');
  return <div className={card}>
    <label className="block">{t.practice}
      <textarea className={field} rows={3} maxLength={500} value={draft} onChange={event => setDraft(event.target.value)} />
    </label>
    <button type="button" className={demoAction} disabled={!draft.trim()} onClick={() => setPreview(draft)}>{t.preview}</button>
    <p role="status" className="whitespace-pre-wrap">{preview && <>{t.unsent}<bdi>{preview}</bdi></>}</p>
  </div>;
}

function DemoPost({ post, subscribed }: { post: CreatorPost; subscribed: boolean }) {
  const { language } = useLanguage();
  const t = demoCreator[language];
  const [liked, setLiked] = useState(false);
  const [opened, setOpened] = useState(false);
  const single = post.priceSats !== undefined;
  // Render a synthetic lock tile, never a blurred copy of the original.
  if (post.isLocked && !(single ? opened : subscribed)) {
    return <article className={`${card} flex flex-col justify-center text-center`}>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 min-h-40 rounded-xl bg-gradient-to-br from-orange-300/10 via-slate-900 to-black/40 px-4 py-6">
        <Lock size={26} className="text-orange-200" aria-hidden />
        <p className="text-sm font-semibold text-gray-200">{single ? t.single : t.members}</p>
        {single && <DemoPrice sats={post.priceSats!} />}
        {single && <button type="button" className={demoAction} onClick={() => setOpened(true)}>{t.unlock}</button>}
      </div>
    </article>;
  }
  return <article className={`${card} flex flex-col items-start`}>
    {post.mediaType === 'video' ? <video controls playsInline preload="none" aria-label={post.caption} poster="/reels/cut0.webp" src={post.mediaUrl} className="aspect-video w-full rounded-xl" /> :
      <img loading="lazy" src={post.mediaUrl} alt="" className="aspect-video object-cover w-full rounded-xl" />}
    {opened && <p role="status" className="text-sm text-orange-200">{t.unlocked}</p>}
    <p className="grow" lang="en">{post.caption}</p>
    <button type="button" className={`${focus} inline-flex gap-2 items-center min-h-12 px-2 rounded-lg tabular-nums aria-pressed:text-orange-300`} aria-pressed={liked} aria-label={liked ? t.unlike : t.like} onClick={() => setLiked(!liked)}>
      <Heart size={18} fill={liked ? 'currentColor' : 'none'} aria-hidden />{(post.likeCount + Number(liked)).toLocaleString(language)}
    </button>
  </article>;
}

export function DemoCreator({ sample, profile }: { sample: Sample; profile: boolean }) {
  const t = demoCreator[useLanguage().language];
  const { satsToDisplay } = useCurrency();
  const labels = filmLabels[useLanguage().language];
  const next = collection[(collection.indexOf(sample)+1)%collection.length];
  const id = useId();
  const [tier, setTier] = useState<typeof tiers[number] | null>(null);
  const [tab, setTab] = useState<typeof tabs[number]>('story');
  const [following, setFollowing] = useState(false);
  const [message, setMessage] = useState(false);
  const [support, setSupport] = useState(false);
  const posts = sample.slug === 'luna-exclusive-videos' ? mockCreatorPosts[sample.slug] : null;
  const name = sample.creator.username;
  const subscribe = <button type="button" className={demoAction} disabled={!!tier} onClick={() => setTier('supporter')}>{tier ? t.subscribed : t.subscribe}</button>;
  const manage = tier && <div className="flex flex-wrap items-center gap-3">
    <p role="status" className="text-orange-200">{t.status(t.tiers[tier][0])}</p>
    <button type="button" className={demoAction} onClick={() => setTier(null)}>{t.cancel}</button>
  </div>;
  const goal = <div className="space-y-2">
    <progress aria-label={t.goal} className="w-full h-2 rounded-full overflow-hidden accent-orange-400" value={sample.total_sats_raised} max={sample.total_sats_goal} />
    <p className="text-gray-300 tabular-nums">{t.progress(satsToDisplay(sample.total_sats_raised), satsToDisplay(sample.total_sats_goal))}</p>
  </div>;
  const feed = posts && <section className="space-y-5">
    <div className="flex flex-wrap gap-4 items-center">
      <h2 className="text-2xl font-bold">{t.posts}</h2>
      {!profile && subscribe}
      <span className="text-sm text-orange-200">{t.free}</span>
    </div>
    {!profile && manage}
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {posts.map(post => <DemoPost key={post.id} post={post} subscribed={!!tier} />)}
    </div>
  </section>;

  return <>
    <header className="grid md:grid-cols-2 gap-6 items-center">
      <FilmRoom item={sample} />
      <div className="space-y-4 min-w-0 [overflow-wrap:anywhere]">
        <p className="text-orange-200">{sample.city} / {posts && !profile ? <Link className={`${focus} inline-flex items-center min-h-12 underline underline-offset-4`} to={`/demo?creator=${name}`}>@{name}</Link> : profile ? t.creator : `@${name}`}</p>
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight">{profile ? `@${name}` : sample.title}</h1>
        <p className="text-gray-300 leading-relaxed">{posts ? t.bio : sample.description}</p>
        <p className="text-sm text-stone-300">{labels[11]}</p>
        {profile ? <div className="flex flex-wrap gap-2">
          <button type="button" className={demoAction} aria-expanded={support} onClick={() => setSupport(!support)}>{t.support(`@${name}`)}</button>
          {subscribe}
          <span className="inline-flex items-center gap-2 text-sm">{labels[10]} · {labels[6]} <DemoPrice sats={sample.levels[0]} /></span>
          <button type="button" className={demoAction} aria-pressed={following} onClick={() => setFollowing(!following)}>{following ? t.following : t.follow}</button>
          <button type="button" className={demoAction} aria-expanded={message} onClick={() => setMessage(!message)}>{t.message}</button>
        </div> : goal}
      </div>
    </header>
    {profile ? <>
      {manage}
      {support && <DemoTips />}
      {message && <MessagePreview />}
      <div role="tablist" aria-label={t.profile} className="flex gap-1 flex-wrap border-b border-white/15">
        {tabs.map((key, index) => <button type="button" key={key} id={`${id}-${key}`} role="tab" aria-selected={key === tab} aria-controls={`${id}-panel`} tabIndex={key === tab ? 0 : -1}
          className={`${focus} min-h-12 px-3 font-bold border-b-2 border-transparent aria-selected:text-orange-300 aria-selected:border-orange-300`} onClick={() => setTab(key)}
          onKeyDown={event => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[tabs.length - 1]
              : tabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
            setTab(next);
            document.getElementById(`${id}-${next}`)?.focus();
          }}>{t.tabs[key]}</button>)}
      </div>
      <section role="tabpanel" tabIndex={0} id={`${id}-panel`} aria-labelledby={`${id}-${tab}`} className={`${focus} space-y-4 leading-relaxed`}>
        {tab === 'story' && <blockquote className="border-l-2 border-orange-300 pl-5 max-w-prose text-lg">{t.story}</blockquote>}
        {tab === 'media' && feed}
        {tab === 'goals' && <>{goal}<Link className={demoAction} to={`/demo?wishlist=${sample.slug}`}>{sample.title}</Link></>}
        {tab === 'updates' && <p>{t.updates}</p>}
        {tab === 'proof' && <p>{t.proof}</p>}
      </section>
    </> : <>
      <section className="grid md:grid-cols-2 gap-5 border-y border-white/15 py-6">
        <div><h2 className="text-xl font-bold mb-2">{labels[4]}</h2><p lang="en" className="text-gray-300 leading-relaxed">{sample.plan}</p></div>
        <div><h2 className="text-xl font-bold mb-2">{labels[5]}</h2><p lang="en" className="text-gray-300 leading-relaxed">{sample.release}</p></div>
      </section>
      <div className="grid md:grid-cols-2 gap-5 items-start">
        <section className={card}>
          <h2 className="text-lg font-bold">{t.items}</h2>
          <ul className="divide-y divide-white/10">
            {sample.lines.map(([title,detail,sats]) => <li className="flex justify-between items-center flex-wrap gap-3 py-4" key={title}>
              <div lang="en" className="flex-1 min-w-[9rem]"><strong>{title}</strong><p className="text-sm text-gray-300 mt-1">{detail}</p></div><DemoPrice sats={sats} />
            </li>)}
          </ul>
          <div className="flex flex-wrap justify-between gap-2 border-t border-white/25 pt-3 font-bold">{labels[3]}<DemoPrice sats={sample.total_sats_goal} /></div>
        </section>
        <DemoTips />
      </div>
      {feed}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold break-words">{t.support(name)}</h2>
        <p className="text-gray-300">{t.memberships}</p>
        <div className="grid md:grid-cols-3 gap-4">
          {tiers.map((key,index) => {
            const [label, benefit] = t.tiers[key];
            return <div className={`${card} flex flex-col ${tier === key ? 'ring-1 ring-orange-300' : ''}`} key={key}>
              <h3 className="text-xl font-bold">{label}</h3>
              <p className="grow text-gray-300">{benefit}</p>
              <div className="flex flex-wrap gap-2 items-center justify-between text-sm">{labels[10]} · {labels[6]} <DemoPrice sats={sample.levels[index]} /></div>
              <button type="button" className={`${demoAction} w-full`} aria-pressed={tier === key} onClick={() => setTier(key)}>{t.tryTier(label)}</button>
            </div>;
          })}
        </div>
        {!posts && manage}
      </section>
      <Link to={`/demo?wishlist=${next.slug}`} className={`${focus} flex items-center flex-wrap justify-between gap-4 rounded-2xl p-4 border border-white/20 hover:border-orange-200`}>
        <img loading="lazy" className="w-32 rounded-xl" src={next.cover_image} alt="" />
        <span className="grow text-orange-200">{labels[7]}<strong className="block text-white text-xl" lang="en">{next.title} →</strong></span>
      </Link>
    </>}
  </>;
}