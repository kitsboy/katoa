import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Check, Copy, Gift, Layers, MessageCircle, UserCheck, UserPlus, Zap } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { PublishedFeed } from '../components/PublishedFeed';
import { PageMeta } from '../components/PageMeta';
import { Modal } from '../components/Modal';
import { ShareButton } from '../components/ShareButton';
import { SilentPaymentHandoff } from '../components/SilentPaymentHandoff';
import { ManageSubscriptionPanel } from '../components/ManageSubscriptionPanel';
import { useToast } from '../components/Toast';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { fetchFollowState, followCreator, unfollowCreator, type FollowSource } from '../lib/followActions';
import { useCreatorSubscriptions } from '../lib/useCreatorSubscriptions';
import { cancelDbSubscription, SUBSCRIPTION_TIER_IDS, subscriptionTierSats } from '../lib/subscriptions';
import { createSubscriptionInvoice } from '../lib/subscriptionInvoice';
import { getBtcPayService } from '../lib/btcpay';
import { supabase } from '../lib/supabase';
import { nostrService } from '../lib/nostr';
import { copyToClipboard } from '../lib/clipboard';
import { bitcoinQrData, lightningQrData } from '../lib/qr';
import { toJsonLdScript } from '../lib/jsonLd';
import { readPublicCreator, type PublicCreator } from './creatorPublic';
import { isMvpReady } from '../lib/mvpReadiness';
import { creatorCopy } from '../i18n/creatorCopy';
import './creatorProfile.css';

export function CreatorProfilePage() {
  const { username = '' } = useParams();
  return <CreatorRoute key={username} username={username} />;
}

function CreatorRoute({ username }: { username: string }) {
  const { language, t } = useLanguage();
  const [profile, setProfile] = useState<PublicCreator | null>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    setFailed(false);
    setProfile(undefined);
    readPublicCreator(username).then(data => {
      if (active) setProfile(data);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [username, attempt]);

  if (profile) return <Creator profile={profile} />;
  const copy = creatorCopy[language];
  const title = failed ? copy.failed : profile === null ? t('creator.profileNotFound') : t('common.loading');
  return <article className="cp-page cp-state">
    <PageMeta title={title} description={title} path={`/u/${encodeURIComponent(username)}`} noindex />
    <h1 role="status">{title}</h1>
    {failed && <button className="cp-button" onClick={() => retry(n => n + 1)}>{copy.retry}</button>}
    {(failed || profile === null) && <div className="cp-actions">
      <Link className="cp-button cp-main" to="/explore">{t('creator.exploreCreators')}</Link>
      <Link className="cp-button" to="/demo">Demo</Link>
    </div>}
  </article>;
}

function nostrRecipient(key?: string | null) {
  if (!key) return null;
  try {
    const hex = nostrService.normalizePubkey(key.trim());
    return /^[a-f0-9]{64}$/i.test(hex) ? nostrService.encodeNpub(hex) : null;
  } catch { return null; }
}

function Follow({ profile, viewer }: { profile: PublicCreator; viewer?: string }) {
  const { language, t } = useLanguage();
  const copy = creatorCopy[language];
  const { toast } = useToast();
  const [busy, setBusy] = useState(true);
  const [state, setState] = useState<{ following: boolean; source: FollowSource }>({ following: false, source: 'local' });
  useEffect(() => {
    let active = true;
    fetchFollowState(profile.username, viewer).then(next => {
      if (active) setState(next);
    }).catch(() => { if (active) toast(copy.failed, 'error'); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [profile.username, viewer, toast, copy.failed]);

  async function toggle() {
    setBusy(true);
    try {
      const action = state.following ? unfollowCreator : followCreator;
      const result = await action({ username: profile.username, nostrPubkey: profile.nostr_pubkey });
      setState(result);
      if (result.following === state.following) {
        toast(result.message, 'info');
        return;
      }
      if (viewer) {
        const table = supabase.from('follows');
        const { error } = result.following
          ? await table.insert({ follower_id: viewer, following_id: profile.id })
          : await table.delete().eq('follower_id', viewer).eq('following_id', profile.id);
        if (error && error.code !== '23505') {
          setState(await fetchFollowState(profile.username, viewer));
          toast(copy.failed, 'error');
        }
      }
    } catch { toast(copy.failed, 'error'); }
    finally { setBusy(false); }
  }
  return <button className="cp-button cp-main" disabled={busy} aria-pressed={state.following} onClick={toggle}>
    {state.following ? <UserCheck /> : <UserPlus />}
    {state.following ? t('dashboard.following') : copy.follow}
    {state.following && (state.source === 'nostr' ? ' · Nostr' : !viewer && ` · ${copy.device}`)}
  </button>;
}

function WalletTarget({ address, uri, label }: { address: string; uri: string; label: string }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  return <div className="cp-wallet">
    <strong>{label}</strong>
    <QRCodeSVG value={uri} size={300} level="H" marginSize={4} title={label} />
    <code>{address}</code>
    <div className="cp-actions">
      <button className="cp-button" aria-label={t('donate.copyAddress')} onClick={async () => {
        if (await copyToClipboard(address) === 'success') setCopied(true);
        else toast(t('favorites.copyFailed'), 'error');
      }}>{copied ? <Check /> : <Copy />}</button>
      <a className="cp-button cp-money" href={uri}>{t('donate.openInWallet')}<ArrowUpRight /></a>
    </div>
  </div>;
}

function Membership({ profile, viewer }: { profile: PublicCreator; viewer: string }) {
  const { language, t } = useLanguage();
  const copy = creatorCopy[language];
  const { toast } = useToast();
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const keys = useMemo(() => [profile.username], [profile.username]);
  const gate = useCreatorSubscriptions(keys);
  useEffect(() => { void getBtcPayService().then(service => setAvailable(Boolean(service))).catch(() => setAvailable(false)); }, []);
  if (gate.mode !== 'db') return null;
  if (gate.subscribed) return <ManageSubscriptionPanel creatorSlug={profile.username} state={gate.state} t={t}
    onUnsubscribe={async () => {
      const ok = await cancelDbSubscription(profile.username);
      gate.refresh();
      toast(ok ? t('creator.unsubscribed') : copy.failed, ok ? 'info' : 'error');
    }} />;
  if (!isMvpReady() || !available) return null;
  async function subscribe(tierId: string) {
    setBusy(true);
    try {
      const invoice = await createSubscriptionInvoice({ creatorId: profile.id, creatorSlug: profile.username, subscriberId: viewer, tierId });
      if (!invoice.ok || !invoice.checkoutLink || new URL(invoice.checkoutLink).protocol !== 'https:') throw new Error();
      window.location.assign(invoice.checkoutLink);
    } catch { toast(copy.failed, 'error'); }
    finally { setBusy(false); }
  }
  return <>
    <button className="cp-button" onClick={() => setOpen(true)}>{t('creator.subscribe')}</button>
    <Modal isOpen={open} onClose={() => setOpen(false)} title={`${t('creator.subscribe')} · @${profile.username}`}>
      <div className="cp-wallet"><p>{copy.settle}</p>
        {SUBSCRIPTION_TIER_IDS.map(id => <button key={id} className="cp-button cp-money" disabled={busy} onClick={() => subscribe(id)}>
          {id} · {subscriptionTierSats(id).toLocaleString(language)} sats <ArrowUpRight />
        </button>)}
      </div>
    </Modal>
  </>;
}

function Creator({ profile }: { profile: PublicCreator }) {
  const { language, t } = useLanguage();
  const copy = creatorCopy[language];
  const { user, isDemoUser, loading } = useAuth();
  const viewer = !isDemoUser ? user?.id : undefined;
  const owner = viewer === profile.id;
  const [search, setSearch] = useSearchParams();
  const lists = search.get('tab') === 'wishlist';
  const [tip, setTip] = useState(false);
  const { username, wishlists, lightning, bitcoin, silent } = profile;
  const path = `/u/${encodeURIComponent(username)}`;
  const recipient = nostrRecipient(profile.nostr_pubkey);
  const cover = profile.banner_url || wishlists.find(list => list.cover_image)?.cover_image;
  const [avatarFailed, setAvatarFailed] = useState(false);
  const readableName = username.replace(/[_-]+/g, ' ').trim() || username;
  return <article className="cp-page" aria-labelledby="cp-title">
    <PageMeta title={`@${username}`} path={path} description={profile.bio || t('creator.profile')} image={profile.avatar_url || cover || undefined} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLdScript({
      '@context': 'https://schema.org', '@type': 'Person', name: username, description: profile.bio,
      url: new URL(path, window.location.origin).href, image: profile.avatar_url || undefined,
    }) }} />
    <div className="cp-cover" aria-hidden="true">
      <svg viewBox="0 0 1080 300" preserveAspectRatio="xMidYMid slice">
        {Array.from({length: 36}, (_, n) => <path key={n} d={`M-60 ${120+n*6} C280 ${-270+n*13} 525 ${560-n*12} 810 ${140-n*2} S1100 ${90+n*10} 1190 110`} />)}
      </svg>
      {cover && <img src={cover} alt="" onError={e => { e.currentTarget.hidden = true; }} />}
    </div>
    <div className="cp-inner">
      <div className="cp-identity">
        <div className="cp-avatar" aria-hidden="true">
          {profile.avatar_url && !avatarFailed ? <img src={profile.avatar_url} alt="" onError={() => setAvatarFailed(true)} /> : Array.from(username)[0]?.toUpperCase()}
        </div>
        <ShareButton url={path} title={`@${username}`} description={profile.bio ?? undefined} />
      </div>
      <div className="cp-intro">
        <div>
          <h1 id="cp-title" dir="auto">{readableName}</h1>
          <p className="cp-handle">@{username}</p>
          {profile.bio && <p className="cp-bio" dir="auto">{profile.bio}</p>}
        </div>
        <div className="cp-actions">
          {owner ? <Link className="cp-button cp-main" to="/dashboard">{t('dashboard.title')}<ArrowUpRight /></Link> : !loading && <>
            <Follow key={viewer} viewer={viewer} profile={profile} />
            {isMvpReady() && !isDemoUser && (lightning || bitcoin || silent) && <button className="cp-button cp-money" onClick={() => setTip(true)}><Zap />{t('creator.tip')}</button>}
            {recipient && !isDemoUser && <Link className="cp-button" to={`/messages?to=${encodeURIComponent(recipient)}`} aria-label={t('nav.messages')}><MessageCircle /></Link>}
            {viewer && <Membership key={viewer} viewer={viewer} profile={profile} />}
          </>}
        </div>
      </div>
      <nav className="cp-tabs" aria-label={t('creator.profile')}>
        {[false, true].map(isList => <button key={String(isList)} aria-pressed={lists === isList} aria-controls="cp-content" onClick={() => {
          const next = new URLSearchParams(search);
          if (isList) next.set('tab', 'wishlist'); else next.delete('tab');
          setSearch(next, { preventScrollReset: true });
        }}>{isList ? <Gift /> : <Layers />}<span>{t(isList ? 'creator.wishlists' : 'creator.posts')}</span>
          {isList && !profile.listError && <small>{wishlists.length}</small>}
        </button>)}
      </nav>
      <div id="cp-content">
        {!lists ? <PublishedFeed creatorId={profile.id} /> : profile.listError || !wishlists.length ? (
          <div className="cp-state"><Gift /><p>{profile.listError ? copy.failed : copy.empty}</p>
            <Link className="cp-button" to="/explore">{t('creator.exploreCreators')}</Link>
          </div>
        ) : <div className="cp-lists">{wishlists.map(list => <Link className="cp-list" key={list.id} to={`/wishlist/${encodeURIComponent(list.slug)}`}>
          {list.cover_image && <img src={list.cover_image} alt="" loading="lazy" onError={e => { e.currentTarget.hidden = true; }} />}
          <div><h2 dir="auto">{list.title}<ArrowUpRight /></h2>
            {list.description && <p dir="auto">{list.description}</p>}
            {list.total_sats_goal > 0 && <>
              <progress value={list.total_sats_raised || 0} max={list.total_sats_goal} aria-label={t('creator.satsRaised')} />
              <strong>{(list.total_sats_raised || 0).toLocaleString(language)} / {list.total_sats_goal.toLocaleString(language)} sats</strong>
            </>}
          </div>
        </Link>)}</div>}
      </div>
    </div>
    <Modal isOpen={tip && !owner && !isDemoUser} onClose={() => setTip(false)} title={`${t('creator.tip')} · @${username}`}>
      <p className="cp-note">{copy.tip}</p>
      {lightning && <WalletTarget address={lightning} uri={lightningQrData(lightning)} label="Lightning" />}
      {bitcoin && <WalletTarget address={bitcoin} uri={bitcoinQrData(bitcoin)} label="Bitcoin" />}
      {silent && <SilentPaymentHandoff address={silent} creatorUsername={username} />}
    </Modal>
  </article>;
}
