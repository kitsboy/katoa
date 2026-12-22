import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { WalletAddressManager } from '../components/WalletAddressManager';
import { CurrencySelector } from '../components/CurrencySelector';
import { Link } from '../components/Link';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { ReferralLinkGenerator } from '../components/ReferralLinkGenerator';
import { useToast } from '../components/Toast';
import { useLanguage } from '../contexts/LanguageContext';
import { PageMeta } from '../components/PageMeta';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { DemoBadge } from '../components/DemoBadge';
import {
  User, Wallet, MapPin,
  Settings as SettingsIcon, Save, Camera, Zap, Check, AlertCircle, LayoutDashboard,
  Heart, TrendingUp, Users, FolderOpen, Stamp, ExternalLink, MessageCircle, Trash2,
  Shield
} from 'lucide-react';
import { Link as RouterLink } from 'react-router-dom';
import { decodePaymentUri } from '../lib/validateAddress';
import { accountCopy } from '../i18n/accountCopy';
import { AccountDestination } from './AccountDestination';
import { destinationError } from './accountValidation';
import {
  clearDemoAccountStorage,
  DEFAULT_THEME_ACCENT,
  getStorage,
  loadThemeAccent,
  saveThemeAccent,
  setStorage,
  STORAGE_KEYS,
} from '../lib/storage';
import { getDemoProjects } from '../lib/demoProjectStore';
import {
  getApiHealth,
  sha256Hex,
  stampGuideUrl,
  stampHash,
  verifyUrl,
  type StampResult,
} from '../lib/satohash';
import {
  hasNip07,
  nip07UserMessage,
  nostrService,
  PLATFORM_NIP05,
  PLATFORM_NPUB,
} from '../lib/nostr';
import { getCreatorTipPresets, setCreatorTipPresets } from '../lib/dmPrefs';
import {
  emptyReceiveChannels,
  loadEstablishedReceiveChannels,
  type ReceiveChannelStatus,
} from '../lib/receiveChannels';

type Tab = 'profile' | 'wallet' | 'projects' | 'shipping' | 'advanced';

/** Honest state chip for one payment channel in the receive register. */
function ReceiveChannelChip({ ready }: { ready: boolean }) {
  const c = accountCopy[useLanguage().language];
  return (
    <span
      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
        ready
          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
          : 'bg-white/5 text-[#c4b8d4] border-white/10'
      }`}
    >
      {ready ? c.saved : c.empty}
    </span>
  );
}

const TIP_PRESET_OPTIONS = [21_000, 50_000, 100_000] as const;
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

type ShippingAddress = {
  id: string;
  name: string;
  line: string;
  city: string;
  country: string;
  notes: string;
};

const EMPTY_SHIPPING: Omit<ShippingAddress, 'id'> = {
  name: '',
  line: '',
  city: '',
  country: '',
  notes: '',
};

type Nip07ChipStatus = 'detected' | 'missing' | 'denied';

function initialNip07Status(): Nip07ChipStatus {
  return hasNip07() ? 'detected' : 'missing';
}

function nip07StatusFromError(err: unknown): Nip07ChipStatus {
  if (!hasNip07()) return 'missing';
  if (/denied|cancelled/i.test(nip07UserMessage(err))) return 'denied';
  return 'detected';
}

function Nip07StatusChip({
  status,
  onRecheck,
}: {
  status: Nip07ChipStatus;
  onRecheck: () => void;
}) {
  const tone =
    status === 'detected'
      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
      : status === 'denied'
        ? 'border-red-500/40 bg-red-500/15 text-red-200'
        : 'border-amber-500/40 bg-amber-500/15 text-amber-200';
  const label = status === 'detected' ? 'Detected' : status === 'denied' ? 'Denied' : 'Missing';
  const hint =
    status === 'detected'
      ? 'Nostr browser extension found. Tap to re-check.'
      : nip07UserMessage(
          new Error(status === 'denied' ? 'Nostr extension denied permission' : 'Nostr extension not found')
        );
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <button
        type="button"
        onClick={onRecheck}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold uppercase tracking-wider min-h-12 touch-manipulation ${tone}`}
        title={hint}
        aria-label={`NIP-07 ${label}. ${hint}`}
      >
        NIP-07 {label}
      </button>
      <p className="text-xs text-gray-300">Uses public relays</p>
    </div>
  );
}

function loadShipping(userId: string): ShippingAddress[] {
  const all = getStorage<Record<string, ShippingAddress[]>>(STORAGE_KEYS.shippingAddresses, {});
  return all[userId] ?? [];
}

function saveShipping(userId: string, list: ShippingAddress[]): void {
  const all = getStorage<Record<string, ShippingAddress[]>>(STORAGE_KEYS.shippingAddresses, {});
  all[userId] = list;
  setStorage(STORAGE_KEYS.shippingAddresses, all);
}

export function SettingsPage() {
  const { user, profile, loading } = useAuth();
  const { t, language } = useLanguage();
  if (loading) return <p className="p-8" role="status">{t('common.loading')}</p>;
  if (!user) return <Link href="/auth?next=/settings" className="inline-flex p-6">{t('common.signIn')}</Link>;
  if (!profile || profile.id !== user.id) return (
    <Card className="max-w-md mx-auto my-12 p-6">
      <p role="alert" className="mb-4">{accountCopy[language].loadError}</p>
      <Button onClick={() => window.location.reload()}>{accountCopy[language].retry}</Button>
    </Card>
  );
  return <AccountSettings key={user.id} />;
}

function AccountSettings() {
  const { user, profile, updateProfile, syncNostrProfile, signOut, isDemoUser } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t, language } = useLanguage();
  const c = accountCopy[language];
  const [activeTab, setActiveTab] = useState<Tab>('profile');
  const [tipPresets, setTipPresets] = useState<number[]>(() => getCreatorTipPresets());
  const [processing, setProcessing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [statsAreDemo, setStatsAreDemo] = useState(false);
  const [stats, setStats] = useState({
    wishlists: 0,
    following: 0,
    contributions: 0,
    projectFollowers: 0,
  });
  const [themeAccent, setThemeAccent] = useState(() => loadThemeAccent() ?? DEFAULT_THEME_ACCENT);
  const [shipping, setShipping] = useState<ShippingAddress[]>([]);
  const [showShippingModal, setShowShippingModal] = useState(false);
  const [shippingForm, setShippingForm] = useState(EMPTY_SHIPPING);
  const [deleteShippingId, setDeleteShippingId] = useState<string | null>(null);
  const [confirmImportNostr, setConfirmImportNostr] = useState(false);
  const [confirmDeleteDemo, setConfirmDeleteDemo] = useState(false);
  const [deletingDemo, setDeletingDemo] = useState(false);

  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [satohashBusy, setSatohashBusy] = useState(false);
  const [satohashHealth, setSatohashHealth] = useState<'unknown' | 'ok' | 'down'>('unknown');
  const [lastStamp, setLastStamp] = useState<StampResult | null>(null);
  const [nostrBusy, setNostrBusy] = useState(false);
  const [nip07Status, setNip07Status] = useState<Nip07ChipStatus>(initialNip07Status);
  // Overlay edits on the latest server profile. Uploads and auth refreshes
  // should neither discard unrelated drafts nor resubmit stale wallet fields.
  const [draft, setDraft] = useState<Partial<Record<'username' | 'bio' | 'lightning_address' | 'nostr_pubkey', string>>>({});
  const [saveFailed, setSaveFailed] = useState<false | 'taken' | 'failed'>(false);
  const dirty = Object.keys(draft).length > 0;
  const profileForm = {
    username: profile?.username ?? '',
    bio: profile?.bio ?? '',
    avatar_url: profile?.avatar_url ?? '',
    banner_url: profile?.banner_url ?? '',
    lightning_address: profile?.lightning_address ?? '',
    nostr_pubkey: profile?.nostr_pubkey ?? '',
    ...draft,
  };

  const [savedChannels, setSavedChannels] = useState<ReceiveChannelStatus>(emptyReceiveChannels);

  // Reload whenever the profile tab is opened so wallet edits made in the
  // Payment Methods tab are reflected here without a page reload.
  useEffect(() => {
    if (!user?.id) {
      setSavedChannels(emptyReceiveChannels());
      return;
    }
    let cancelled = false;
    loadEstablishedReceiveChannels(user.id, {
      preferLocal: isDemoUser || !isSupabaseConfigured(),
      profileLightning: profile?.lightning_address,
    }).then((next) => {
      if (!cancelled) setSavedChannels(next);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id, isDemoUser, profile?.lightning_address, activeTab]);

  const receiveIdentity = {
    ...savedChannels,
    nostr: !!profile?.nostr_pubkey && !destinationError('nostr', profile.nostr_pubkey),
  };

  useEffect(() => {
    if (user) {
      loadStats();
      setShipping(loadShipping(user.id));
    }
    // loadStats reads isDemoUser; shipping is keyed by user id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isDemoUser]);

  async function loadStats() {
    if (!user) return;

    if (isDemoUser) {
      const projects = getDemoProjects();
      const wishlists = projects.reduce((n, p) => n + (p.wishlist_count ?? 0), 0);
      setStatsAreDemo(true);
      setStats({
        wishlists,
        following: 0,
        contributions: 0,
        projectFollowers: 0,
      });
      return;
    }

    if (!isSupabaseConfigured()) {
      setStatsAreDemo(true);
      setStats({ wishlists: 0, following: 0, contributions: 0, projectFollowers: 0 });
      return;
    }

    try {
      const [wishlistsRes, followingRes, contributionsRes, followersRes] = await Promise.all([
        supabase.from('wishlists').select('id', { count: 'exact', head: true }).eq('creator_id', user.id),
        supabase.from('follows').select('id', { count: 'exact', head: true }).eq('follower_id', user.id),
        supabase.from('contributions').select('id', { count: 'exact', head: true }).eq('contributor_id', user.id),
        supabase.from('project_follows').select('id', { count: 'exact', head: true }).eq('project_creator_id', user.id),
      ]);

      setStatsAreDemo(false);
      setStats({
        wishlists: wishlistsRes.count || 0,
        following: followingRes.count || 0,
        contributions: contributionsRes.count || 0,
        projectFollowers: followersRes.count || 0,
      });
    } catch (error) {
      console.error('Error loading stats:', error);
      setStatsAreDemo(true);
      setStats({ wishlists: 0, following: 0, contributions: 0, projectFollowers: 0 });
      toast('Could not load live stats — not showing empty counts as live', 'error');
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (processing || !dirty) return;
    const ln = profileForm.lightning_address.trim();
    const npub = profileForm.nostr_pubkey.trim();
    if (destinationError('lightning', ln) || destinationError('nostr', npub)) {
      document.getElementById(destinationError('lightning', ln) ? 'profile-lightning' : 'profile-nostr')?.focus();
      return;
    }
    setProcessing(true);
    setSaveFailed(false);
    try {
      const { error } = await updateProfile({
        ...draft,
        ...(draft.username !== undefined && { username: draft.username.trim() }),
        ...(draft.lightning_address !== undefined && { lightning_address: decodePaymentUri(ln) || null }),
        ...(draft.nostr_pubkey !== undefined && { nostr_pubkey: npub || null }),
      });
      if (error) throw error;
      setDraft({});
      toast(t('success.saved'), 'success');
    } catch (error) {
      setSaveFailed(draft.username !== undefined && error instanceof Object && 'code' in error && error.code === '23505' ? 'taken' : 'failed');
    } finally {
      setProcessing(false);
    }
  }

  async function checkSatohashHealth() {
    const health = await getApiHealth();
    setSatohashHealth(health.ok ? 'ok' : 'down');
    return health.ok;
  }

  /** Timestamp a canonical snapshot of the profile with Satohash (OTS on Bitcoin). */
  async function handleTimestampProfile() {
    if (!user || satohashBusy) return;
    setSatohashBusy(true);
    try {
      const snapshot = JSON.stringify({
        app: 'katoa',
        kind: 'profile-snapshot',
        user_id: user.id,
        email: user.email ?? null,
        username: profileForm.username,
        bio: profileForm.bio,
        lightning_address: profileForm.lightning_address,
        nostr_pubkey: profileForm.nostr_pubkey,
        stamped_at: new Date().toISOString(),
      });
      const hash = await sha256Hex(snapshot);
      const filename = `katoa-profile-${profileForm.username || user.id.slice(0, 8)}.json`;
      const result = await stampHash(hash, { filename });
      setLastStamp(result);
      toast('Profile snapshot timestamped with Satohash', 'success');
    } catch (err) {
      console.error('Satohash stamp error:', err);
      toast(
        err instanceof Error ? err.message : 'Satohash timestamp failed',
        'error'
      );
    } finally {
      setSatohashBusy(false);
    }
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (file.size > MAX_AVATAR_BYTES) {
      toast('Avatar must be 5MB or smaller', 'error');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => setAvatarPreview(reader.result as string);
    reader.readAsDataURL(file);

    setProcessing(true);
    try {
      if (isDemoUser) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result));
          r.onerror = () => reject(new Error('Could not read image'));
          r.readAsDataURL(file);
        });
        const result = await updateProfile({ avatar_url: dataUrl });
        if (result.error) throw result.error;
        setAvatarPreview(null);
        setShowSuccess(true);
        toast('Avatar saved on this device (demo)', 'success');
        setTimeout(() => setShowSuccess(false), 3000);
        return;
      }

      const fileExt = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
      const fileName = `${user!.id}/avatar-${Date.now()}.${fileExt || 'bin'}`;

      const { error: uploadError } = await supabase.storage
        .from('media')
        .upload(fileName, file, { contentType: file.type || undefined });

      if (uploadError) {
        console.error('Upload error:', uploadError);
        throw uploadError;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('media')
        .getPublicUrl(fileName);

      const result = await updateProfile({ avatar_url: publicUrl });

      if (result.error) {
        console.error('Profile update error:', result.error);
        throw result.error;
      }

      setAvatarPreview(null);
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (error) {
      console.error('Error uploading avatar:', error);
      setAvatarPreview(null);
      toast(`${t('error.uploadAvatar')}: ${(error as Error).message}`, 'error');
    } finally {
      setProcessing(false);
      e.target.value = '';
    }
  }

  function persistShipping(next: ShippingAddress[]) {
    if (!user) return;
    setShipping(next);
    saveShipping(user.id, next);
  }

  function handleSaveShipping(e: React.FormEvent) {
    e.preventDefault();
    if (!shippingForm.name.trim() || !shippingForm.line.trim()) {
      toast('Name and street line are required', 'error');
      return;
    }
    const row: ShippingAddress = {
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `ship-${Date.now()}`,
      name: shippingForm.name.trim(),
      line: shippingForm.line.trim(),
      city: shippingForm.city.trim(),
      country: shippingForm.country.trim(),
      notes: shippingForm.notes.trim(),
    };
    persistShipping([row, ...shipping]);
    setShippingForm(EMPTY_SHIPPING);
    setShowShippingModal(false);
    toast('Address saved on this device', 'success');
  }

  async function recheckNip07() {
    if (!hasNip07()) {
      setNip07Status('missing');
      toast(nip07UserMessage(new Error('Nostr extension not found')), 'error');
      return;
    }
    try {
      await window.nostr!.getPublicKey();
      setNip07Status('detected');
    } catch (e) {
      const next = nip07StatusFromError(e);
      setNip07Status(next);
      toast(nip07UserMessage(e), 'error');
    }
  }

  async function handleDeleteDemoAccount() {
    setDeletingDemo(true);
    try {
      clearDemoAccountStorage();
      await signOut();
      toast('Demo data cleared on this device', 'success');
      navigate('/', { replace: true });
    } finally {
      setDeletingDemo(false);
      setConfirmDeleteDemo(false);
    }
  }

  async function handleBannerUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setProcessing(true);
    try {
      const file = files[0];
      if (isDemoUser) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result));
          r.onerror = () => reject(new Error('Could not read image'));
          r.readAsDataURL(file);
        });
        const result = await updateProfile({ banner_url: dataUrl });
        if (result.error) throw result.error;
        setShowSuccess(true);
        toast('Banner saved on this device (demo)', 'success');
        setTimeout(() => setShowSuccess(false), 3000);
        return;
      }

      const fileExt = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
      const fileName = `${user!.id}/banner-${Date.now()}.${fileExt || 'bin'}`;

      const { error: uploadError } = await supabase.storage
        .from('media')
        .upload(fileName, file, { contentType: file.type || undefined });

      if (uploadError) {
        console.error('Upload error:', uploadError);
        throw uploadError;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('media')
        .getPublicUrl(fileName);

      const result = await updateProfile({ banner_url: publicUrl });

      if (result.error) {
        console.error('Profile update error:', result.error);
        throw result.error;
      }

      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (error) {
      console.error('Error uploading banner:', error);
      toast(`${t('error.uploadBanner')}: ${(error as Error).message}`, 'error');
    } finally {
      setProcessing(false);
    }
  }

  const tabs = [
    { id: 'profile', icon: User }, { id: 'wallet', icon: Wallet },
    { id: 'projects', icon: LayoutDashboard }, { id: 'shipping', icon: MapPin },
    { id: 'advanced', icon: SettingsIcon },
  ] as const;

  return (
    <div className="min-h-[100dvh] bg-[#12081c] text-white [overflow-wrap:anywhere]">
      <PageMeta title={c.settings} description={c.settings} path="/settings" noindex />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumbs items={[{ label: t('pricing.feat.dashboard.title'), href: '/dashboard' }, { label: c.settings }]} className="mb-4" />
        <h1 className="text-3xl sm:text-4xl font-bold font-display mb-6">{c.settings}</h1>
        {showSuccess && <p role="status" className="text-emerald-200 mb-4">{t('success.saved')}</p>}
        <div className="flex flex-col lg:flex-row gap-5">
          <div className="lg:w-64 shrink-0 min-w-0">
            <Card className="sticky top-24 p-2">
              <nav className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1" aria-label={c.settings}>
                {tabs.map(({ id, icon: Icon }) => (
                  <button key={id} type="button" aria-pressed={activeTab === id}
                    onClick={() => setActiveTab(id)} id={`settings-tab-${id}`}
                    className="min-h-12 flex items-center text-left gap-2 px-2 rounded-lg text-sm font-semibold text-[#c4b8d4] aria-pressed:bg-violet-400/20 aria-pressed:text-white">
                    <Icon size={18} aria-hidden className="shrink-0 text-violet-300" />{c[id]}
                  </button>
                ))}
              </nav>
              {dirty && <p role="status" className="px-2 py-2 text-amber-200 text-sm">{c.unsaved}</p>}
            </Card>
          </div>
          <div className="flex-1 min-w-0" role="region" aria-labelledby={`settings-tab-${activeTab}`}>
            {activeTab === 'profile' && (
              <Card className="p-4 sm:p-7 ring-1 ring-bitcoin-orange-500/40">
                <h2 className="text-2xl font-display font-bold mb-4">{c.profile}</h2>
                <form onSubmit={handleSaveProfile} onChange={() => setSaveFailed(false)}>
                  <fieldset disabled={processing} className="min-w-0 space-y-5">
                  {/* Live Profile Preview */}
                  <div className="rounded-xl border border-white/15 bg-[#160e24] overflow-hidden">
                    <button type="button" className="relative block w-full h-28 sm:h-36 bg-violet-400/10"
                      onClick={() => document.getElementById('banner-upload')?.click()}>
                      {profileForm.banner_url && <img src={profileForm.banner_url} alt="" className="w-full h-full object-cover" />}
                      <span className="absolute right-2 top-2 inline-flex gap-2 items-center rounded-lg bg-[#12081c]/90 p-3 text-sm">
                        <Camera size={18} aria-hidden />{c.banner}
                      </span>
                    </button>
                    <div className="flex gap-3 items-center px-4 py-3">
                      <button type="button" aria-label={c.avatar} onClick={() => document.getElementById('avatar-upload')?.click()}
                        className="relative shrink-0 grid place-items-center rounded-full w-16 h-16 bg-violet-400/20">
                        {(avatarPreview || profileForm.avatar_url) && <img src={avatarPreview || profileForm.avatar_url} alt="" className="rounded-full w-16 h-16 object-cover" />}
                        <Camera size={24} aria-hidden className="absolute bottom-0 right-0 p-1 bg-[#12081c] rounded-lg" />
                      </button>
                      <div className="min-w-0">
                        <p className="text-lg font-semibold">{profileForm.username || c.username}</p>
                        <p className="text-sm text-[#c4b8d4] whitespace-pre-wrap">{profileForm.bio}</p>
                      </div>
                    </div>
                  </div>
                  {/* Hidden file inputs */}
                  <input
                    type="file"
                    id="banner-upload"
                    accept="image/*"
                    onChange={handleBannerUpload}
                    className="hidden"
                  />
                  <input
                    type="file"
                    id="avatar-upload"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />

                  <div className="grid grid-cols-1 gap-5">
                    <Input label={c.username} pattern=".*\S.*" value={profileForm.username} required
                      onChange={e => setDraft({ ...draft, username: e.target.value })} />
                    <div>
                      <label htmlFor="profile-bio" className="block text-sm mb-2">{c.bio}</label>
                      <textarea id="profile-bio" value={profileForm.bio}
                        onChange={e => setDraft({ ...draft, bio: e.target.value })}
                        placeholder={t('settings.placeholder.bio')}
                        className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-xl text-white text-base placeholder:text-[#c4b8d4] focus:ring-2 focus:ring-neon-cyan-500" rows={3} />
                    </div>
                    <AccountDestination kind="lightning" value={profileForm.lightning_address}
                      onChange={lightning_address => setDraft({ ...draft, lightning_address })} />
                    <AccountDestination kind="nostr" value={profileForm.nostr_pubkey}
                      onChange={nostr_pubkey => setDraft({ ...draft, nostr_pubkey })} />
                    {saveFailed && <p role="alert" className="text-red-200">{saveFailed === 'taken' ? c.taken : t('error.updateProfile')}</p>}
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" className="flex-1 min-h-12" loading={processing} disabled={!dirty || nostrBusy}>
                        <Save size={18} aria-hidden className="mr-2" />{saveFailed ? c.retry : t('common.save')}
                      </Button>
                      {dirty && <Button type="button" variant="ghost" onClick={() => { setDraft({}); setSaveFailed(false); }}>{t('common.cancel')}</Button>}
                    </div>
                    <div>
                      <div className="min-w-0">
                        <label className="block text-sm font-bold text-gray-200 mb-3 uppercase tracking-wider">
                          {c.currency}
                        </label>
                        <div className="px-4 py-4 bg-[#160e24] border border-white/10 rounded-xl">
                          <CurrencySelector />
                          <p className="text-xs text-gray-300 mt-2">{c.currencyHint}</p>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#160e24] border border-white/15">
                      <h3 className="font-semibold mb-3">{c.wallet}</h3>
                      <div className="space-y-4">
                        <div className="flex items-start gap-3">
                          <div className={`mt-1 shrink-0 p-1.5 rounded-lg ${receiveIdentity.lightning ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/5 text-[#c4b8d4]'}`}>
                            <Zap size={16} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold text-white">Lightning</p>
                              <ReceiveChannelChip ready={receiveIdentity.lightning} />
                            </div>
                            <p className="text-xs text-[#c4b8d4]">LUD-16 · LNURL · BOLT11</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <div className={`mt-1 shrink-0 p-1.5 rounded-lg ${receiveIdentity.onchain ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/5 text-[#c4b8d4]'}`}>
                            <Wallet size={16} className="text-orange-400" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold text-white">{c.chain}</p>
                              <ReceiveChannelChip ready={receiveIdentity.onchain} />
                            </div>
                            <p className="text-xs text-[#c4b8d4]">Bitcoin · L1</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <div className={`mt-1 shrink-0 p-1.5 rounded-lg ${receiveIdentity.silent ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/5 text-[#c4b8d4]'}`}>
                            <Shield size={16} className="text-violet-300" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold text-white">{c.silent}</p>
                              <ReceiveChannelChip ready={receiveIdentity.silent} />
                            </div>
                            <p className="text-xs text-[#c4b8d4]">BIP-352 · silent: / sp:</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <div className={`mt-1 shrink-0 p-1.5 rounded-lg ${receiveIdentity.nostr ? 'bg-cyan-500/20 text-cyan-400' : 'bg-white/5 text-[#c4b8d4]'}`}>
                            <Wallet size={16} className="text-cyan-300" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold text-white">Nostr</p>
                              <ReceiveChannelChip ready={receiveIdentity.nostr} />
                            </div>
                            <p className="text-xs text-[#c4b8d4]">{c.identity}</p>
                          </div>
                        </div>
                        </div>

                      </div>
                      <Button type="button" variant="outline" className="min-h-12" onClick={() => {
                        setActiveTab('wallet');
                        document.getElementById('settings-tab-wallet')?.focus();
                      }}><Wallet size={18} className="mr-2" />{c.wallet}</Button>
                      <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                        <Button type="button" variant="outline" className="min-h-12"
                          disabled={nostrBusy || dirty}
                          onClick={async () => {
                            setNostrBusy(true);
                            try {
                              if (!hasNip07()) {
                                setNip07Status('missing');
                                toast(nip07UserMessage(new Error('Nostr extension not found')), 'error');
                                return;
                              }
                              const pk = await window.nostr!.getPublicKey();
                              const npub = nostrService.encodeNpub(pk);
                              if (destinationError('nostr', npub)) throw new Error(c.keyError);
                              const result = await updateProfile({ nostr_pubkey: npub });
                              if (result.error) throw result.error;
                              setNip07Status('detected');
                              toast('Linked NIP-07 public key (we never see your private key)', 'success');
                            } catch (e) {
                              setNip07Status(nip07StatusFromError(e));
                              toast(nip07UserMessage(e), 'error');
                            } finally {
                              setNostrBusy(false);
                            }
                          }}
                        >
                          Link NIP-07 extension
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-12"
                          disabled={nostrBusy || dirty}
                          onClick={() => setConfirmImportNostr(true)}
                        >
                          Import from Nostr (kind-0)
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-12"
                          disabled={nostrBusy || dirty || !profileForm.lightning_address.includes('@') || !!destinationError('lightning', profileForm.lightning_address)}
                          onClick={async () => {
                            setNostrBusy(true);
                            try {
                              if (!profileForm.lightning_address.trim()) {
                                toast('Add a Lightning address first so your Nostr profile can carry a lud16.', 'error');
                                return;
                              }
                              const lud16 = profileForm.lightning_address.trim();
                              const result = await nostrService.publishProfile({
                                lud16,
                                name: profileForm.username || undefined,
                                about: profileForm.bio || undefined,
                                picture: profileForm.avatar_url || undefined,
                                website: 'https://katoa.org',
                              });
                              if (!result.ok) {
                                toast(result.message || 'Publish failed', 'error');
                                return;
                              }
                              toast(`Published kind 0 with lud16 to ${result.accepted.length} relay(s)`, 'success');
                              await nostrService.publishRelayList();
                            } catch (e) {
                              toast(nip07UserMessage(e), 'error');
                            } finally {
                              setNostrBusy(false);
                            }
                          }}
                        >
                          Publish lud16 + relays (NIP-65)
                        </Button>
                      </div>
                      <p className="text-[11px] text-[#c4b8d4]">
                        Platform NIP-05: <span className="text-[#c4b8d4]">{PLATFORM_NIP05}</span>
                        {' · '}
                        <span className="font-mono text-gray-300 break-all">{PLATFORM_NPUB.slice(0, 16)}…</span>
                        {' · '}
                        Creator handles (you@katoa.org) — see docs/NOSTR-NIP05.md
                      </p>

                    <div className="p-6 bg-[#160e24] rounded-xl border border-white/10">
                      <label className="block text-sm font-bold text-gray-200 mb-2 uppercase tracking-wider">
                        {t('tipMenu.presetsLabel')}
                      </label>
                      <p className="text-xs text-gray-300 mb-3">{t('tipMenu.help')}</p>
                      <div className="flex flex-wrap gap-2" role="group" aria-label={t('tipMenu.presetsLabel')}>
                        {TIP_PRESET_OPTIONS.map((sats) => {
                          const active = tipPresets.includes(sats);
                          return (
                            <button
                              key={sats}
                              type="button"
                              aria-pressed={active}
                              className={`min-h-12 px-4 rounded-xl border font-bold text-sm transition-colors ${
                                active
                                  ? 'border-bitcoin-orange-500/50 bg-bitcoin-orange-500/20 text-bitcoin-orange-200'
                                  : 'border-white/10 bg-white/5 text-[#c4b8d4] hover:border-white/20'
                              }`}
                              onClick={() => {
                                const next = active
                                  ? tipPresets.filter((n) => n !== sats)
                                  : [...tipPresets, sats].sort((a, b) => a - b).slice(0, 6);
                                const saved = next.length ? next : [21000, 50000, 100000];
                                setCreatorTipPresets(saved);
                                setTipPresets(saved);
                                toast(
                                  `Tip presets: ${saved.map((n) => `${n / 1000}k`).join(', ')}`,
                                  'success'
                                );
                              }}
                            >
                              {(sats / 1000).toFixed(0)}k
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[11px] text-[#c4b8d4] mt-2">
                        Stored on this device. Used on wishlist tip menus.
                      </p>
                    </div>

                    <div className="p-6 bg-[#160e24] rounded-xl border border-white/10">
                      <p className="text-sm font-bold text-gray-200 mb-3 uppercase tracking-wider">
                        {c.publicLinks}
                      </p>
              <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                {profile?.username && <RouterLink
                  to={`/u/${encodeURIComponent(profile.username)}`}
                  className="inline-flex items-center justify-center min-h-12 px-4 rounded-xl border border-white/10 text-sm text-neon-cyan-400 hover:bg-white/5"
                >
                  <User size={16} className="mr-2" />
                  {c.publicProfile} /u/{profile.username}
                </RouterLink>}
                <RouterLink
                  to="/nip05"
                  className="inline-flex items-center justify-center min-h-12 px-4 rounded-xl border border-white/10 text-sm text-gray-300 hover:bg-white/5"
                >
                  {c.claim}
                </RouterLink>
                <RouterLink
                  to="/messages"
                  className="inline-flex items-center justify-center min-h-12 px-4 rounded-xl border border-white/10 text-sm text-gray-300 hover:bg-white/5"
                >
                  <MessageCircle size={16} className="mr-2" />
                  {t('nav.messages')}
                </RouterLink>
              </div>
                      {dirty && <p className="mt-2 text-sm text-amber-200">{c.savedLinks}</p>}
                    </div>

                    <div className="p-6 bg-[#160e24] rounded-xl border border-white/10">
                      <label className="block text-sm font-bold text-gray-200 mb-4 uppercase tracking-wider" htmlFor="theme-accent">
                        Theme Accent Color
                      </label>
                      <div className="flex items-center gap-4">
                        <input
                          id="theme-accent"
                          type="color"
                          value={themeAccent}
                          onChange={(e) => {
                            const color = e.target.value;
                            setThemeAccent(color);
                            saveThemeAccent(color);
                          }}
                          className="w-20 h-20 min-h-12 min-w-[44px] rounded-xl cursor-pointer border-4 border-white/10 hover:border-orange-500 transition-colors"
                        />
                        <div>
                          <p className="text-white font-bold mb-1">Choose Your Color</p>
                          <p className="text-sm text-gray-300">
                            Saved on this device as <code className="text-[#c4b8d4]">--theme-accent</code>
                          </p>
                          <p className="text-xs font-mono text-gray-300 mt-1">{themeAccent}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  </fieldset>
                </form>
                <div className="mt-6 border-t border-white/10 pt-6"><ReferralLinkGenerator /></div>
              </Card>
            )}

            {activeTab === 'wallet' && (
              <Card className="p-4 sm:p-7">
                <div className="flex items-center gap-3 mb-5">
                  <div className="p-3 bg-emerald-500/20 rounded-xl">
                    <Wallet size={28} className="text-emerald-500" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-display font-bold text-white">{c.wallet}</h2>
                    <p className="text-[#c4b8d4]">{c.lnHint}</p>
                  </div>
                </div>
                <div className="mb-6">
                  <Nip07StatusChip status={nip07Status} onRecheck={() => void recheckNip07()} />
                </div>
                <WalletAddressManager />
              </Card>
            )}

            {activeTab === 'projects' && (
              <Card className="p-4 sm:p-7">
                <div className="flex items-center gap-3 mb-5">
                  <div className="p-3 bg-cyan-500/20 rounded-xl">
                    <LayoutDashboard size={28} className="text-cyan-500" />
                  </div>
                  <div>
                    <h2 className="text-3xl font-black text-white">Projects & Analytics</h2>
                    <p className="text-[#c4b8d4]">
                      {statsAreDemo
                        ? 'Device preview — not live Katoa stats'
                        : 'Overview of your wishlists and activity'}
                    </p>
                  </div>
                </div>

                <div className="space-y-6">
                  {statsAreDemo && (
                    <div className="flex items-center gap-2 text-sm text-[#c4b8d4]">
                      <DemoBadge title="Counts from this device, not the live Katoa database" />
                      <span>Demo/offline counts are labeled so empty live numbers are not shown as real.</span>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-6 bg-gradient-to-br from-orange-500/10 to-orange-600/5 rounded-xl border border-orange-500/30 hover:border-orange-500/50 transition-all">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-orange-500/20 rounded-lg">
                          <FolderOpen size={24} className="text-orange-500" />
                        </div>
                        <span className="text-4xl font-black text-white">{stats.wishlists}</span>
                      </div>
                      <h4 className="text-lg font-bold text-white mb-1">Wishlists</h4>
                      <p className="text-orange-400 text-sm font-medium">
                        {statsAreDemo ? 'On this device' : 'Active projects'}
                      </p>
                    </div>

                    <div className="p-6 bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 rounded-xl border border-emerald-500/30 hover:border-emerald-500/50 transition-all">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-emerald-500/20 rounded-lg">
                          <Heart size={24} className="text-emerald-500" />
                        </div>
                        <span className="text-4xl font-black text-white">{stats.following}</span>
                      </div>
                      <h4 className="text-lg font-bold text-white mb-1">Following</h4>
                      <p className="text-emerald-400 text-sm font-medium">
                        {statsAreDemo ? 'Not tracked in demo' : 'Creators you support'}
                      </p>
                    </div>

                    <div className="p-6 bg-gradient-to-br from-cyan-500/10 to-cyan-600/5 rounded-xl border border-cyan-500/30 hover:border-cyan-500/50 transition-all">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-cyan-500/20 rounded-lg">
                          <Wallet size={24} className="text-cyan-500" />
                        </div>
                        <span className="text-4xl font-black text-white">{stats.contributions}</span>
                      </div>
                      <h4 className="text-lg font-bold text-white mb-1">Contributions</h4>
                      <p className="text-cyan-400 text-sm font-medium">
                        {statsAreDemo ? 'Not tracked in demo' : 'Payments made'}
                      </p>
                    </div>

                    <div className="p-6 bg-gradient-to-br from-purple-500/10 to-purple-600/5 rounded-xl border border-purple-500/30 hover:border-purple-500/50 transition-all">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-purple-500/20 rounded-lg">
                          <Users size={24} className="text-purple-500" />
                        </div>
                        <span className="text-4xl font-black text-white">{stats.projectFollowers}</span>
                      </div>
                      <h4 className="text-lg font-bold text-white mb-1">Followers</h4>
                      <p className="text-purple-400 text-sm font-medium">
                        {statsAreDemo ? 'Not tracked in demo' : 'Project supporters'}
                      </p>
                    </div>
                  </div>

                  <div className="p-8 bg-[#160e24] rounded-xl border border-white/10">
                    <div className="flex items-center gap-4 mb-6">
                      <div className="p-4 bg-cyan-500/20 rounded-xl">
                        <TrendingUp size={32} className="text-cyan-500" />
                      </div>
                      <div>
                        <h3 className="text-2xl font-black text-white mb-1">Manage Your Projects</h3>
                        <p className="text-[#c4b8d4]">Create, edit, and track all your wishlists and campaigns</p>
                      </div>
                    </div>
                    <Link href="/dashboard" className="flex items-center justify-center rounded-xl w-full bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 font-black text-lg py-6 shadow-[0_0_30px_rgba(6,182,212,0.3)]">
                      <LayoutDashboard size={28} className="mr-3" aria-hidden />
                      {c.openDashboard}
                    </Link>
                  </div>
                </div>
              </Card>
            )}

            {activeTab === 'shipping' && (
              <Card className="p-4 sm:p-7">
                <div className="flex items-center gap-3 mb-5">
                  <div className="p-3 bg-purple-500/20 rounded-xl">
                    <MapPin size={28} className="text-purple-500" />
                  </div>
                  <div>
                    <h2 className="text-3xl font-black text-white">Shipping Addresses</h2>
                    <p className="text-[#c4b8d4]">
                      Stored on this device. Shown to gifters you choose — Katoa does not ship items.
                    </p>
                  </div>
                </div>

                <div className="flex justify-end mb-4">
                  <Button
                    type="button"
                    onClick={() => {
                      setShippingForm(EMPTY_SHIPPING);
                      setShowShippingModal(true);
                    }}
                    className="bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 font-bold min-h-12"
                  >
                    <MapPin size={20} className="mr-2" />
                    Add Address
                  </Button>
                </div>

                {shipping.length === 0 ? (
                  <div className="text-center py-16 bg-[#160e24] rounded-xl border border-white/10">
                    <div className="inline-flex items-center justify-center w-20 h-20 bg-purple-500/20 rounded-2xl mb-6">
                      <MapPin size={40} className="text-purple-500" />
                    </div>
                    <h3 className="text-2xl font-bold text-white mb-2">No Addresses Yet</h3>
                    <p className="text-[#c4b8d4] mb-6 max-w-md mx-auto">
                      Add a shipping address if you want physical gifts. It stays on this device and is only shown to gifters you choose.
                    </p>
                    <Button
                      type="button"
                      onClick={() => setShowShippingModal(true)}
                      className="bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 font-bold text-lg px-8 py-3 shadow-lg min-h-12"
                    >
                      <MapPin size={20} className="mr-2" />
                      Add Address
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {shipping.map((addr) => (
                      <div
                        key={addr.id}
                        className="p-4 rounded-xl border border-white/10 bg-[#160e24] flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-white font-bold">{addr.name}</p>
                          <p className="text-gray-300 text-sm">{addr.line}</p>
                          <p className="text-[#c4b8d4] text-sm">
                            {[addr.city, addr.country].filter(Boolean).join(', ')}
                          </p>
                          {addr.notes && <p className="text-gray-300 text-xs mt-1">{addr.notes}</p>}
                        </div>
                        <button
                          type="button"
                          onClick={() => setDeleteShippingId(addr.id)}
                          className="p-2 text-[#c4b8d4] hover:text-red-400 min-h-12 min-w-[44px] flex items-center justify-center"
                          aria-label={`Delete ${addr.name}`}
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {activeTab === 'advanced' && (
              <Card className="p-4 sm:p-7">
                <div className="flex items-center gap-3 mb-5">
                  <div className="p-3 bg-gray-500/20 rounded-xl">
                    <SettingsIcon size={28} className="text-[#c4b8d4]" />
                  </div>
                  <div>
                    <h2 className="text-3xl font-black text-white">Advanced Settings</h2>
                    <p className="text-[#c4b8d4]">Account details and security options</p>
                  </div>
                </div>
                <div className="mb-6">
                  <Nip07StatusChip status={nip07Status} onRecheck={() => void recheckNip07()} />
                </div>

                <div className="space-y-6">
                  <div className="p-5 rounded-xl border border-neon-cyan-500/20 bg-neon-cyan-500/5">
                    <p className="text-sm text-gray-300 leading-relaxed mb-3">
                      KATOA is non-custodial — we never hold your sats. Read how keys, data, and payments work.
                    </p>
                    <Link
                      href="/security"
                      className="inline-flex items-center gap-2 text-sm font-semibold text-neon-cyan-400 hover:underline min-h-12"
                    >
                      <AlertCircle size={16} />
                      Security & custody →
                    </Link>
                  </div>

                  <div className="p-6 bg-[#160e24] rounded-xl border border-white/10">
                    <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                      <User size={20} className="text-[#c4b8d4]" />
                      Account Information
                    </h3>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between p-4 bg-white/[0.03] rounded-lg border border-white/10">
                        <div>
                          <p className="text-[#c4b8d4] text-sm font-medium">Email Address</p>
                          <p className="text-white font-bold text-lg">{user?.email}</p>
                        </div>
                        <Check size={20} className="text-emerald-500" />
                      </div>
                      <div className="flex items-center justify-between p-4 bg-white/[0.03] rounded-lg border border-white/10">
                        <div>
                          <p className="text-[#c4b8d4] text-sm font-medium">Account ID</p>
                          <p className="text-white font-mono text-sm">{user?.id}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 bg-[#160e24] rounded-xl border border-bitcoin-orange-500/30">
                    <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                      <Stamp size={20} className="text-bitcoin-orange-500" />
                      Timestamp with Satohash
                    </h3>
                    <p className="text-[#c4b8d4] text-sm mb-4 leading-relaxed">
                      Anchor a SHA-256 snapshot of your profile to Bitcoin via OpenTimestamps.
                      Your data stays local until you stamp — only the hash is sent to Satohash.
                    </p>
                    <div className="flex flex-wrap items-center gap-3 mb-4">
                      <Button
                        type="button"
                        onClick={handleTimestampProfile}
                        loading={satohashBusy}
                        className="bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-bold"
                      >
                        <Stamp size={18} className="mr-2" />
                        Timestamp profile snapshot
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={async () => {
                          const ok = await checkSatohashHealth();
                          toast(
                            ok ? 'Satohash API is reachable' : 'Satohash API unreachable',
                            ok ? 'success' : 'error'
                          );
                        }}
                        className="border-white/15 text-white"
                      >
                        Check API
                      </Button>
                      <a
                        href={stampGuideUrl()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm text-bitcoin-orange-400 hover:text-bitcoin-orange-300 font-medium"
                      >
                        Open Satohash
                        <ExternalLink size={14} />
                      </a>
                      {satohashHealth !== 'unknown' && (
                        <span
                          className={`text-xs font-semibold uppercase tracking-wider ${
                            satohashHealth === 'ok' ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          API {satohashHealth}
                        </span>
                      )}
                    </div>
                    {lastStamp && (
                      <div className="p-4 bg-white/[0.03] rounded-lg border border-white/10 space-y-2">
                        <p className="text-xs font-semibold text-[#c4b8d4] uppercase tracking-wider">
                          Last stamp
                        </p>
                        <p className="text-white font-mono text-xs break-all">
                          {lastStamp.hash}
                        </p>
                        <p className="text-[#c4b8d4] text-sm">
                          Status: <span className="text-white font-medium">{lastStamp.status}</span>
                          {lastStamp.id ? (
                            <>
                              {' · '}
                              <a
                                href={verifyUrl(lastStamp.id)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-bitcoin-orange-400 hover:underline"
                              >
                                Verify on Satohash
                              </a>
                            </>
                          ) : null}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="p-6 bg-red-500/10 rounded-xl border border-red-500/30">
                    <h3 className="text-xl font-bold text-red-400 mb-4 flex items-center gap-2">
                      <AlertCircle size={20} />
                      Danger Zone
                    </h3>
                    {isDemoUser ? (
                      <>
                        <p className="text-gray-300 mb-4 leading-relaxed">
                          This is a demo session. Delete clears this device&apos;s demo storage and signs you out.
                          It does not wipe a live Katoa account.
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          className="border-red-500 text-red-400 hover:bg-red-500/20 hover:border-red-400 font-bold min-h-12"
                          onClick={() => setConfirmDeleteDemo(true)}
                        >
                          Delete demo data
                        </Button>
                      </>
                    ) : (
                      <>
                        <p className="text-gray-300 mb-4 leading-relaxed">
                          Self-serve account deletion is not available in the app. Email{' '}
                          <a
                            href="mailto:hello@giveabit.io?subject=Katoa%20account%20deletion"
                            className="text-red-300 underline"
                          >
                            hello@giveabit.io
                          </a>{' '}
                          to request a real wipe. We will not pretend this button deleted your account.
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          disabled
                          className="border-red-500/40 text-red-400/60 font-bold min-h-12 cursor-not-allowed"
                          title="Email hello@giveabit.io — in-app delete is not available"
                        >
                          Delete Account
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>

      <Modal
        isOpen={showShippingModal}
        onClose={() => setShowShippingModal(false)}
        title="Add shipping address"
        size="md"
      >
        <form onSubmit={handleSaveShipping} className="space-y-4">
          <p className="text-sm text-[#c4b8d4]">
            Saved on this device. Shown to gifters you choose — not a public listing.
          </p>
          <Input
            label="Name"
            value={shippingForm.name}
            onChange={(e) => setShippingForm({ ...shippingForm, name: e.target.value })}
            required
            autoComplete="name"
          />
          <Input
            label="Street line"
            value={shippingForm.line}
            onChange={(e) => setShippingForm({ ...shippingForm, line: e.target.value })}
            required
            autoComplete="street-address"
          />
          <Input
            label="City"
            value={shippingForm.city}
            onChange={(e) => setShippingForm({ ...shippingForm, city: e.target.value })}
            autoComplete="address-level2"
          />
          <Input
            label="Country"
            value={shippingForm.country}
            onChange={(e) => setShippingForm({ ...shippingForm, country: e.target.value })}
            autoComplete="country-name"
          />
          <div>
            <label htmlFor="shipping-notes" className="block text-sm font-medium text-gray-300 mb-2">
              Notes
            </label>
            <textarea
              id="shipping-notes"
              value={shippingForm.notes}
              onChange={(e) => setShippingForm({ ...shippingForm, notes: e.target.value })}
              className="w-full px-4 py-3 min-h-[88px] bg-white/5 border border-white/10 rounded-xl text-white text-base"
              placeholder="Apartment, pickup notes…"
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
            <Button type="button" variant="outline" className="flex-1 min-h-12" onClick={() => setShowShippingModal(false)}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1 min-h-12">
              Save address
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={deleteShippingId !== null}
        title="Remove shipping address?"
        message="This only deletes the address stored on this device."
        confirmLabel="Remove"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => {
          if (deleteShippingId) persistShipping(shipping.filter((a) => a.id !== deleteShippingId));
          setDeleteShippingId(null);
        }}
        onCancel={() => setDeleteShippingId(null)}
      />

      <ConfirmDialog
        isOpen={confirmImportNostr}
        title="Import from Nostr (kind-0)"
        message="Replace avatar, bio, and Lightning address with your kind-0 profile from relays? Katoa never sees your private key."
        confirmLabel="Import"
        cancelLabel="Cancel"
        variant="primary"
        loading={nostrBusy}
        onConfirm={async () => {
          setNostrBusy(true);
          try {
            const { error } = await syncNostrProfile();
            if (error) {
              toast(error.message, 'error');
              return;
            }
            toast('Imported kind-0 profile from relays', 'success');
            setConfirmImportNostr(false);
          } finally {
            setNostrBusy(false);
          }
        }}
        onCancel={() => setConfirmImportNostr(false)}
      />

      <ConfirmDialog
        isOpen={confirmDeleteDemo}
        title="Clear demo data?"
        message="This clears demo projects, wallets, shipping, and inbox stored on this device, then signs you out. It does not delete a live Katoa account."
        confirmLabel="Clear and sign out"
        cancelLabel="Cancel"
        variant="danger"
        loading={deletingDemo}
        onConfirm={handleDeleteDemoAccount}
        onCancel={() => setConfirmDeleteDemo(false)}
      />
    </div>
  );
}