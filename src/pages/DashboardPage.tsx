import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { PublishingStudio } from '../components/PublishingStudio';
import { fanCopy } from '../i18n/fanCopy';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/Button';
import { SectionHeader } from '../components/SectionHeader';
import { Card } from '../components/Card';
import { Modal } from '../components/Modal';
import { Input } from '../components/Input';
import { Link } from '../components/Link';
import { supabase, asRows } from '../lib/supabase';
import type { Project as DbProject } from '../types/database';
import {
  Plus,
  Edit,
  Trash2,
  Settings,
  Gift,
  Users,
  FolderOpen,
  ExternalLink,
  Zap,
  MessageCircle,
  LayoutTemplate,
  Compass,
  Wallet,
  Search,
  UserRound,
  AtSign,
  type LucideIcon,
} from 'lucide-react';
import { PageMeta } from '../components/PageMeta';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { useToast } from '../components/Toast';
import { useLanguage } from '../contexts/LanguageContext';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { EmbedSnippet } from '../components/EmbedSnippet';
import { ReferralLinkGenerator } from '../components/ReferralLinkGenerator';
import { StatsCard } from '../components/StatsCard';
import { VisibilityBadge } from '../components/VisibilityBadge';
import { OnboardingChecklist } from '../components/OnboardingChecklist';
import { GlassCallout } from '../components/GlassCallout';
import { CardSkeleton } from '../components/Skeleton';
import { EarningsPanel } from '../components/EarningsPanel';
import { EarningsChannelBreakdown } from '../components/EarningsChannelBreakdown';
import { CoverImageUpload } from '../components/CoverImageUpload';
import { PreviewReadinessPanel } from '../components/PreviewReadinessPanel';
import { PaymentAuditPanel } from '../components/PaymentAuditPanel';

import { getStorage, setStorage, STORAGE_KEYS } from '../lib/storage';
import { fetchLiveEarnings } from '../lib/earnings';
import { DEMO_USER_ID } from '../lib/demoAuth';
import { dashboardProfileHref, SAMPLE_PROFILE } from '../lib/dashboardLinks';
import { mockWishlists } from '../data/mockWishlists';
import { createPaymentHealth } from '../lib/paymentHealth';

type Project = DbProject & { wishlist_count?: number };

type SupportedFavorite = {
  id: string;
  title: string;
  slug: string;
};

const DEMO_PROJECTS: Project[] = [
  {
    id: 'demo-proj-skate',
    creator_id: DEMO_USER_ID,
    title: 'Skate Colombia',
    description: 'A community skatepark and youth program in Medellín — ramps, safety gear, and after-school sessions.',
    slug: 'skate-colombia',
    background_url: '/images/mock/pexels-2a6bfc8ddf.jpeg',
    wallet_address: null,
    lightning_address: 'demo@getalby.com',
    nostr_pubkey: null,
    visibility: 'public',
    created_at: '2026-06-01T00:00:00Z',
    wishlist_count: 5,
  },
  {
    id: 'demo-proj-studio',
    creator_id: DEMO_USER_ID,
    title: 'Studio drops',
    description: 'Members-only video series funded directly in sats. Draft until you’re ready to publish.',
    slug: 'studio-drops',
    background_url: '/images/mock/pexels-7867fa1faf.jpeg',
    wallet_address: null,
    lightning_address: 'demo@getalby.com',
    nostr_pubkey: null,
    visibility: 'draft',
    created_at: '2026-07-12T00:00:00Z',
    wishlist_count: 2,
  },
];

type OwnedWishlist = {
  id: string;
  title: string;
  slug: string;
  cover_image: string | null;
  total_sats_goal: number;
  total_sats_raised: number;
  visibility: string;
  projectSlug: string;
};

type LiveWishlistRow = {
  id: string;
  title: string;
  slug: string;
  cover_image: string | null;
  total_sats_goal: number | null;
  total_sats_raised: number | null;
  visibility: string | null;
  project_id: string | null;
};

function toOwnedWishlists(rows: LiveWishlistRow[], slugByProjectId: Record<string, string>): OwnedWishlist[] {
  return rows.map((w) => ({
    id: w.id,
    title: w.title,
    slug: w.slug,
    cover_image: w.cover_image,
    total_sats_goal: w.total_sats_goal || 0,
    total_sats_raised: w.total_sats_raised || 0,
    visibility: w.visibility || 'public',
    projectSlug: (w.project_id && slugByProjectId[w.project_id]) || '',
  }));
}

function demoOwnedWishlists(): OwnedWishlist[] {
  const map: Record<string, string> = {
    'medellin-skate-park': 'skate-colombia',
    'luna-exclusive-videos': 'studio-drops',
    'sasha-vip-content': 'studio-drops',
  };
  return mockWishlists
    .filter((w) => map[w.slug])
    .map((w) => ({
      id: w.id,
      title: w.title,
      slug: w.slug,
      cover_image: w.cover_image,
      total_sats_goal: w.total_sats_goal,
      total_sats_raised: w.total_sats_raised,
      visibility: 'public',
      projectSlug: map[w.slug],
    }));
}

function visibilitySentence(visibility: string | null | undefined): string {
  const key = (visibility || 'draft').toLowerCase();
  if (key === 'public') return 'Anyone with the link can view this.';
  if (key === 'private' || key === 'unlisted') return 'Not listed in Explore.';
  return 'Only you can see this.';
}

function resolveStoredFavorites(owned: OwnedWishlist[]): SupportedFavorite[] {
  const ids = getStorage<string[]>(STORAGE_KEYS.exploreFavorites, []);
  if (ids.length === 0) return [];

  const byId = new Map<string, SupportedFavorite>();
  for (const w of owned) {
    byId.set(w.id, { id: w.id, title: w.title, slug: w.slug });
  }
  for (const w of mockWishlists) {
    if (!byId.has(w.id)) byId.set(w.id, { id: w.id, title: w.title, slug: w.slug });
  }

  return ids.map((id) => byId.get(id) ?? { id, title: id, slug: '' });
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function formatSats(sats: number): string {
  if (sats >= 100_000_000) return `${(sats / 100_000_000).toFixed(2)} BTC`;
  if (sats >= 1000) return `${(sats / 1000).toFixed(sats >= 10_000 ? 0 : 1)}k`;
  return `${sats}`;
}

export function DashboardPage() {
  const { user, profile, isDemoUser } = useAuth();
  const { toast } = useToast();
  const { t, language } = useLanguage();
  const copy = fanCopy[language];
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingProject, setEditingProject] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    slug: '',
  });
  const [editFormData, setEditFormData] = useState<{
    title: string;
    description: string;
    visibility: 'public' | 'private' | 'draft';
  } | null>(null);
  const [processing, setProcessing] = useState(false);
  const [stats, setStats] = useState({
    totalProjects: 0,
    totalWishlists: 0,
    totalRaised: 0,
  });
  const [deleteProjectId, setDeleteProjectId] = useState<string | null>(null);
  const [mainTab, setMainTab] = useState<'projects' | 'wishlists' | 'earnings'>('projects');
  const [projectQuery, setProjectQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [liveOwnedWishlists, setLiveOwnedWishlists] = useState<OwnedWishlist[]>([]);
  const [showCreatorPreview, setShowCreatorPreview] = useState(false);

  const persistDemoProjects = useCallback((next: Project[]) => {
    setStorage(STORAGE_KEYS.demoDashboardProjects, next);
  }, []);

  const loadProjects = useCallback(async () => {
    if (!user) return;
    try {
      if (isDemoUser) {
        const stored = getStorage<Project[]>(STORAGE_KEYS.demoDashboardProjects, []);
        const list = stored.length > 0 ? stored : DEMO_PROJECTS;
        if (stored.length === 0) persistDemoProjects(DEMO_PROJECTS);
        setProjects(list);
        setLiveOwnedWishlists([]);
        return;
      }

      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('creator_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const projectList = asRows<DbProject>(data);
      const slugByProjectId: Record<string, string> = {};
      projectList.forEach((p) => {
        slugByProjectId[p.id] = p.slug;
      });

      let liveRows: LiveWishlistRow[] = [];
      try {
        const { data: wishlistRows, error: wishlistError } = await supabase
          .from('wishlists')
          .select('id, title, slug, cover_image, total_sats_goal, total_sats_raised, visibility, project_id')
          .eq('creator_id', user.id)
          .order('created_at', { ascending: false });

        if (wishlistError) throw wishlistError;
        liveRows = asRows<LiveWishlistRow>(wishlistRows);

        const missingProjectIds = [
          ...new Set(
            liveRows
              .map((w) => w.project_id)
              .filter((id): id is string => typeof id === 'string' && id.length > 0 && !slugByProjectId[id])
          ),
        ];
        if (missingProjectIds.length > 0) {
          const { data: extraProjects } = await supabase
            .from('projects')
            .select('id, slug')
            .in('id', missingProjectIds);
          (extraProjects || []).forEach((p) => {
            slugByProjectId[p.id] = p.slug;
          });
        }

        setLiveOwnedWishlists(toOwnedWishlists(liveRows, slugByProjectId));
      } catch (wishlistLoadError) {
        console.error('Error loading owned wishlists:', wishlistLoadError);
        setLiveOwnedWishlists([]);
      }

      const countByProject: Record<string, number> = {};
      liveRows.forEach((row) => {
        if (row.project_id) {
          countByProject[row.project_id] = (countByProject[row.project_id] || 0) + 1;
        }
      });

      setProjects(
        projectList.map((p) => ({
          ...p,
          wishlist_count: countByProject[p.id] || 0,
        }))
      );
    } catch (error) {
      console.error('Error loading projects:', error);
      toast(t('error.loadDashboard'), 'error');
    } finally {
      setLoading(false);
    }
  }, [user, isDemoUser, persistDemoProjects, toast, t]);

  const loadStats = useCallback(async () => {
    if (!user) return;
    if (isDemoUser) {
      const list = getStorage<Project[]>(STORAGE_KEYS.demoDashboardProjects, DEMO_PROJECTS);
      setStats({
        totalProjects: list.length,
        totalWishlists: list.reduce((sum, p) => sum + (p.wishlist_count || 0), 0),
        totalRaised: 3_250_000,
      });
      return;
    }

    try {
      const { count: projectCount } = await supabase
        .from('projects')
        .select('id', { count: 'exact', head: true })
        .eq('creator_id', user.id);

      const { data: wishlistData, count: wishlistCount } = await supabase
        .from('wishlists')
        .select('total_sats_raised', { count: 'exact' })
        .eq('creator_id', user.id);

      const wishlistRaised = wishlistData?.reduce((sum, w) => sum + (w.total_sats_raised || 0), 0) || 0;
      const live = await fetchLiveEarnings(user.id);
      const totalRaised = live && live.lifetimeSats > 0 ? live.lifetimeSats : wishlistRaised;

      setStats({
        totalProjects: projectCount || 0,
        totalWishlists: wishlistCount || 0,
        totalRaised,
      });
    } catch (error) {
      console.error('Error loading stats:', error);
      toast(t('error.loadDashboard'), 'error');
    }
  }, [user, isDemoUser, toast, t]);

  useEffect(() => {
    if (user) {
      void loadProjects();
      void loadStats();
    }
  }, [user, loadProjects, loadStats]);

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!user || processing) return;

    setProcessing(true);
    const slug = formData.slug || slugify(formData.title);
    try {
      if (isDemoUser) {
        const created: Project = {
          id: `demo-${Date.now()}`,
          creator_id: user.id,
          title: formData.title,
          description: formData.description,
          slug,
          background_url: null,
          wallet_address: null,
          lightning_address: profile?.lightning_address || null,
          nostr_pubkey: null,
          visibility: 'draft',
          created_at: new Date().toISOString(),
          wishlist_count: 0,
        };
        const next = [created, ...projects];
        setProjects(next);
        persistDemoProjects(next);
        setStats((s) => ({ ...s, totalProjects: next.length }));
        setShowCreateModal(false);
        setFormData({ title: '', description: '', slug: '' });
        toast(t('dashboard.createDemo'), 'success');
        return;
      }

      const { error } = await supabase.from('projects').insert({
        creator_id: user.id,
        title: formData.title,
        description: formData.description,
        slug,
        visibility: 'draft',
      });

      if (error) throw error;

      await loadProjects();
      await loadStats();
      setShowCreateModal(false);
      setFormData({ title: '', description: '', slug: '' });
      toast(t('success.saved'), 'success');
    } catch (error: unknown) {
      console.error('Error creating project:', error);
      const message = error instanceof Error ? error.message : t('error.createProject');
      toast(message, 'error');
    } finally {
      setProcessing(false);
    }
  }

  async function handleDeleteProject(projectId: string) {
    setProcessing(true);
    try {
      if (isDemoUser) {
        const next = projects.filter((p) => p.id !== projectId);
        setProjects(next);
        persistDemoProjects(next);
        setStats((s) => ({ ...s, totalProjects: next.length }));
        setDeleteProjectId(null);
        toast(t('success.deleted'));
        return;
      }

      const { error } = await supabase.from('projects').delete().eq('id', projectId);
      if (error) throw error;

      await loadProjects();
      await loadStats();
      setDeleteProjectId(null);
      toast(t('success.deleted'));
    } catch (error) {
      console.error('Error deleting project:', error);
      toast(t('error.deleteProject'), 'error');
    } finally {
      setProcessing(false);
    }
  }

  async function handleBackgroundUpload(file: File | null, projectId: string) {
    if (isDemoUser) {
      setProjects((prev) => {
        const next = prev.map((p) => {
          if (p.id !== projectId) return p;
          const prevUrl = p.background_url;
          if (prevUrl?.startsWith('blob:')) URL.revokeObjectURL(prevUrl);
          return { ...p, background_url: file ? URL.createObjectURL(file) : null };
        });
        persistDemoProjects(next);
        return next;
      });
      return;
    }

    if (!user) return;

    setProcessing(true);
    try {
      if (!file) {
        const { error: updateError } = await supabase
          .from('projects')
          .update({ background_url: null })
          .eq('id', projectId);
        if (updateError) throw updateError;
        await loadProjects();
        return;
      }

      const fileExt = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
      const fileName = `${user.id}/project-${projectId}-${Date.now()}.${fileExt || 'bin'}`;

      const { error: uploadError } = await supabase.storage
        .from('media')
        .upload(fileName, file, { contentType: file.type || undefined });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from('media').getPublicUrl(fileName);

      const { error: updateError } = await supabase
        .from('projects')
        .update({ background_url: publicUrl })
        .eq('id', projectId);

      if (updateError) throw updateError;

      await loadProjects();
    } catch (error) {
      console.error('Error uploading background:', error);
      toast(`${t('error.uploadBackground')}: ${(error as Error).message}`, 'error');
    } finally {
      setProcessing(false);
    }
  }

  function startEditingProject(project: Project) {
    setEditingProject(project.id);
    setEditFormData({
      title: project.title,
      description: project.description,
      visibility: project.visibility,
    });
  }

  function cancelEditing() {
    setEditingProject(null);
    setEditFormData(null);
  }

  async function handleUpdateProject(projectId: string) {
    if (!editFormData || processing) return;

    setProcessing(true);
    try {
      if (isDemoUser) {
        const next = projects.map((p) =>
          p.id === projectId
            ? { ...p, title: editFormData.title, description: editFormData.description, visibility: editFormData.visibility }
            : p
        );
        setProjects(next);
        persistDemoProjects(next);
        cancelEditing();
        toast(t('success.saved'), 'success');
        return;
      }

      const { error } = await supabase
        .from('projects')
        .update({
          title: editFormData.title,
          description: editFormData.description,
          visibility: editFormData.visibility,
        })
        .eq('id', projectId);

      if (error) throw error;

      await loadProjects();
      cancelEditing();
    } catch (error) {
      console.error('Error updating project:', error);
      toast(t('error.updateProject'), 'error');
    } finally {
      setProcessing(false);
    }
  }

  async function handleBulkVisibility(visibility: Project['visibility']) {
    if (selectedIds.length === 0 || processing) return;
    setProcessing(true);
    try {
      if (isDemoUser) {
        const next = projects.map((p) => (selectedIds.includes(p.id) ? { ...p, visibility } : p));
        setProjects(next);
        persistDemoProjects(next);
        setSelectedIds([]);
        toast(t('success.saved'), 'success');
        return;
      }
      await Promise.all(
        selectedIds.map((id) => supabase.from('projects').update({ visibility }).eq('id', id))
      );
      await loadProjects();
      setSelectedIds([]);
      toast(t('success.saved'), 'success');
    } catch {
      toast(t('error.updateProject'), 'error');
    } finally {
      setProcessing(false);
    }
  }

  const displayName = profile?.username || user?.email?.split('@')[0] || 'creator';
  const publicProfileHref = dashboardProfileHref(isDemoUser, profile?.username);
  const initial = displayName[0]?.toUpperCase() || 'K';
  const missingLightning = !profile?.lightning_address;
  const projectSlug = projects.find(project => project.slug?.trim())?.slug;

  const q = projectQuery.trim().toLowerCase();
  const visibleProjects = q
    ? projects.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q)
      )
    : projects;
  const ownedWishlists = isDemoUser ? demoOwnedWishlists() : liveOwnedWishlists;
  const supportedFavorites = useMemo(
    () => isDemoUser ? resolveStoredFavorites(demoOwnedWishlists()) : [],
    [isDemoUser],
  );
  const isLiveEmpty = !isDemoUser && projects.length === 0 && ownedWishlists.length === 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-charcoal-950 pt-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6" role="status" aria-label={t('dashboard.loading')}>
          <CardSkeleton />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
          <div className="grid lg:grid-cols-3 gap-4">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-charcoal-950 pb-24 md:pb-8">
      <PageMeta
        title={t('dashboard.title')}
        description="Manage your KATOA projects, wishlists, and Bitcoin donations from your creator dashboard."
        path="/dashboard"
        noindex
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
        <Breadcrumbs items={[{ label: t('dashboard.title') }]} className="mb-6" />

        <header className="mb-8">
          <div className="flex flex-col lg:flex-row lg:items-center gap-5">
            <div className="flex items-start gap-4 flex-1 min-w-0">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt=""
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-white/15 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-bitcoin-orange-500 to-amber-600 flex items-center justify-center text-white font-bold text-xl shrink-0">
                  {initial}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.18em] text-bitcoin-orange-400 font-semibold mb-1">
                  {t('dashboard.welcome')}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white leading-tight truncate">
                  @{displayName}
                </h1>
                <p className="text-[#c4b8d4] text-sm mt-1">{t('dashboard.subtitle')}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5">
                  {profile?.lightning_address && (
                    <p className="text-sm text-[#c4b8d4] flex items-center gap-1.5 truncate">
                      <Zap size={12} className="text-bitcoin-orange-400 shrink-0" />
                      {profile.lightning_address}
                    </p>
                  )}
                  {!isLiveEmpty && (
                    <Link
                      href={publicProfileHref}
                      className="text-sm text-bitcoin-orange-300 hover:text-bitcoin-orange-200 inline-flex items-center gap-1.5 min-h-12"
                    >
                      <ExternalLink size={14} />
                      {isDemoUser ? 'View sample profile' : copy.profile}
                    </Link>
                  )}
                </div>
              </div>
            </div>
            {!isLiveEmpty && (
              <div className="flex flex-wrap gap-2 shrink-0">
                <Link href="/settings">
                  <Button variant="outline">
                    <Settings size={16} className="mr-2" />
                    {t('dashboard.quick.settings')}
                  </Button>
                </Link>
                <Button variant="bitcoin" onClick={() => setShowCreateModal(true)}>
                  <Plus size={16} className="mr-2" />
                  {t('dashboard.newProject')}
                </Button>
              </div>
            )}
          </div>
        </header>

        <div className="flex flex-wrap gap-3 mb-6 items-center">
          <Link href="/" className="inline-flex items-center gap-2 min-h-12 px-4 rounded-xl bg-neon-cyan-500/10 text-neon-cyan-500 font-semibold">
            <Users size={18} />{copy.home}
          </Link>
          <Link href="/explore" className="inline-flex items-center gap-2 min-h-12 px-4 rounded-xl bg-white/5 text-white font-semibold">
            <Compass size={18} />{copy.explore}
          </Link>
        </div>
        {!isDemoUser && (
          <div className="mb-8 space-y-3">
            <PublishingStudio />
            <p className="text-sm text-[#c4b8d4]">{copy.publish}</p>
          </div>
        )}
        {isLiveEmpty ? (
          <LiveEmptyStart
            publicProfileHref={publicProfileHref}
            onCreate={() => setShowCreateModal(true)}
          />
        ) : (
          <>
        {missingLightning && (
          <GlassCallout variant="bitcoin" className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm">{t('dashboard.lightningMissing')}</p>
            <Link href="/settings">
              <Button variant="bitcoin" size="sm">
                <Wallet size={14} className="mr-1.5" />
                {t('dashboard.lightningMissingCta')}
              </Button>
            </Link>
          </GlassCallout>
        )}

        <nav className="flex flex-wrap gap-2 mb-8" aria-label="Dashboard shortcuts">
          <QuickLink href="/messages" icon={MessageCircle} label={t('dashboard.quick.messages')} />
          <QuickLink href="/templates" icon={LayoutTemplate} label={t('dashboard.quick.templates')} />
          <QuickLink href="/creators" icon={Users} label="Creators" />
          <QuickLink href={publicProfileHref} icon={UserRound} label={isDemoUser ? 'Sample profile' : t('creator.profile')} />
          <QuickLink href="/nip05" icon={AtSign} label="NIP-05" />
          <QuickLink href="/settings" icon={Wallet} label="Wallet" />
        </nav>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mb-10">
          <StatsCard
            title={t('dashboard.projects')}
            value={stats.totalProjects}
            icon={FolderOpen}
            gradient="from-bitcoin-orange-500 to-amber-600"
          />
          <StatsCard
            title={t('dashboard.wishlists')}
            value={stats.totalWishlists}
            icon={Gift}
            gradient="from-neon-cyan-500 to-sky-600"
            delay={60}
          />
          <StatsCard
            title={t('dashboard.raised')}
            value={formatSats(stats.totalRaised)}
            subtitle="sats"
            icon={Zap}
            gradient="from-emerald-500 to-teal-600"
            delay={120}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-12">
            <section>
              <div className="flex flex-wrap gap-2 mb-5" role="tablist" aria-label="Dashboard views">
                {(
                  [
                    ['projects', t('dashboard.yourProjects'), projects.length],
                    ['wishlists', t('dashboard.wishlists'), ownedWishlists.length],
                    ['earnings', t('dashboard.raised'), null],
                  ] as const
                ).map(([id, label, count]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={mainTab === id}
                    onClick={() => setMainTab(id)}
                    className={`min-h-[40px] px-4 rounded-full text-sm font-semibold border transition-colors ${
                      mainTab === id
                        ? 'bg-bitcoin-orange-500/15 border-bitcoin-orange-500/40 text-bitcoin-orange-200'
                        : 'bg-white/[0.03] border-white/10 text-[#c4b8d4] hover:text-white'
                    }`}
                  >
                    {label}
                    {count !== null ? ` · ${count}` : ''}
                  </button>
                ))}
              </div>

              {mainTab === 'projects' && (
                <>
              <SectionHeader
                size="md"
                align="left"
                title={t('dashboard.yourProjects')}
                subtitle={t('dashboard.yourProjectsSub')}
                action={
                  <Button variant="outline" size="sm" onClick={() => setShowCreateModal(true)}>
                    <Plus size={16} className="mr-1.5" />
                    {t('dashboard.newProject')}
                  </Button>
                }
              />

              {projects.length > 0 && (
                <div className="flex flex-col sm:flex-row gap-2 mb-5">
                  <label className="relative flex-1">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#c4b8d4]" />
                    <input
                      value={projectQuery}
                      onChange={(e) => setProjectQuery(e.target.value)}
                      placeholder="Search projects…"
                      className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder-gray-500"
                      aria-label="Search projects"
                    />
                  </label>
                  {selectedIds.length > 0 && (
                    <div className="flex flex-wrap gap-2 items-center">
                      <span className="text-xs text-[#c4b8d4]">{selectedIds.length} selected</span>
                      <Button size="sm" variant="outline" onClick={() => handleBulkVisibility('public')}>
                        Public
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleBulkVisibility('private')}>
                        Private
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleBulkVisibility('draft')}>
                        Draft
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {projects.length === 0 ? (
                <Card variant="glass">
                  <EmptyState
                    icon={<FolderOpen size={32} />}
                    title={t('dashboard.empty.title')}
                    description={t('dashboard.empty.description')}
                    actionLabel={t('dashboard.empty.action')}
                    onAction={() => setShowCreateModal(true)}
                    secondaryLabel="Browse templates"
                    secondaryHref="/templates"
                  />
                </Card>
              ) : visibleProjects.length === 0 ? (
                <p className="text-sm text-[#c4b8d4] py-8 text-center">No projects match that search.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {visibleProjects.map((project) => (
                    <div key={project.id} className="relative">
                      <label className="absolute top-3 left-3 z-20">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(project.id)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(project.id) ? prev.filter((id) => id !== project.id) : [...prev, project.id]
                            )
                          }
                          className="w-4 h-4 rounded border-white/30 bg-black/40"
                          aria-label={`Select ${project.title}`}
                        />
                      </label>
                    <ProjectCard
                      project={project}
                      editing={editingProject === project.id}
                      editFormData={editFormData}
                      processing={processing}
                      onPreview={() => setShowCreatorPreview(true)}
                      t={t}
                      onImageUrl={(url) => {
                        if (url === '') void handleBackgroundUpload(null, project.id);
                      }}
                      onFile={(file) => {
                        void handleBackgroundUpload(file, project.id);
                      }}
                      onEdit={() => startEditingProject(project)}
                      onCancelEdit={cancelEditing}
                      onSaveEdit={() => handleUpdateProject(project.id)}
                      onDelete={() => setDeleteProjectId(project.id)}
                      onEditChange={setEditFormData}
                    />
                    </div>
                  ))}
                </div>
              )}
                </>
              )}

              {mainTab === 'wishlists' && (
                <div>
                  <SectionHeader
                    size="md"
                    align="left"
                    title={t('dashboard.wishlists')}
                    subtitle="Lists under your projects — open one to fund or edit."
                  />
                  {ownedWishlists.length === 0 ? (
                    <Card variant="glass">
                      <EmptyState
                        icon={<Gift size={28} />}
                        title="No wishlists yet"
                        description="Create a project, then add wishlists from Manage."
                        actionLabel={t('dashboard.newProject')}
                        onAction={() => setShowCreateModal(true)}
                      />
                    </Card>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {ownedWishlists.map((w) => (
                        <Card key={w.id} variant="glass" className="overflow-hidden h-full">
                          <FollowCover src={w.cover_image} fallback={<Gift size={28} className="text-gray-600" />} />
                          <div className="p-4">
                            <VisibilityBadge visibility={w.visibility} />
                            <p className="text-xs text-[#c4b8d4] mt-1.5">{visibilitySentence(w.visibility)}</p>
                            <h3 className="text-base font-bold text-white mt-2 line-clamp-1">{w.title}</h3>
                            {w.projectSlug ? <p className="text-sm text-[#c4b8d4] mt-1">/{w.projectSlug}</p> : null}
                            {w.total_sats_goal > 0 && (
                              <p className="text-xs text-[#c4b8d4] mt-2">
                                {Math.round((w.total_sats_raised / w.total_sats_goal) * 100)}% funded
                              </p>
                            )}
                            <Button variant="outline" size="sm" className="mt-4 w-full" onClick={() => setShowCreatorPreview(true)}>
                              <ExternalLink size={14} className="mr-1.5" />
                              Preview as public
                            </Button>
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {mainTab === 'earnings' && (
                <div id="dashboard-earnings">
                  <SectionHeader size="md" align="left" title={t('dashboard.raised')} />
                  <EarningsPanel isDemo={isDemoUser} userId={user?.id} />
                  <EarningsChannelBreakdown isDemo={isDemoUser} userId={user?.id} className="mt-5" />
                  <PaymentAuditPanel
                    items={[]}
                    health={createPaymentHealth({
                      provider: 'btcpay',
                      environment: isDemoUser ? 'demo' : 'staged',
                      status: 'unconfigured',
                      details: 'Provider health becomes live after the server connector is configured.',
                    })}
                  />
                </div>
              )}
            </section>

            {isDemoUser && <YouSupportList favorites={supportedFavorites} />}
          </div>

          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24 lg:self-start">
            <OnboardingChecklist key={user?.id} variant="dark" projectSlug={projectSlug} onCreateProject={() => setShowCreateModal(true)} />

            <Card variant="glass" className="p-5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-bitcoin-orange-400 mb-2">
                {t('dashboard.growTitle')}
              </p>
              <p className="text-sm text-[#c4b8d4] leading-relaxed mb-3">{t('dashboard.growBody')}</p>
              <div className="flex flex-wrap gap-2">
                <Link href="/templates" className="text-xs font-semibold text-bitcoin-orange-300 hover:underline min-h-12 inline-flex items-center">
                  {t('dashboard.quick.templates')} →
                </Link>
                <Link href="/creators" className="text-xs font-semibold text-[#c4b8d4] hover:underline min-h-12 inline-flex items-center">
                  Creator playbook →
                </Link>
                <Link href="/explore?videos=1" className="text-xs font-semibold text-[#c4b8d4] hover:underline min-h-12 inline-flex items-center">
                  {t('dashboard.videoHintLink')} →
                </Link>
              </div>
            </Card>

            {!isDemoUser && <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#c4b8d4] mb-3 px-1">
                {t('dashboard.sectionShare')}
              </p>
              <div className="space-y-3">
                <ReferralLinkGenerator campaign={displayName} />
                {profile?.username && <EmbedSnippet path={publicProfileHref} title={`Support ${displayName} on KATOA`} />}
              </div>
            </div>}
          </aside>
        </div>
          </>
        )}
      </div>

      <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title={t('dashboard.createTitle')}>
        <form onSubmit={handleCreateProject} className="space-y-5">
          <div>
            <Input
              label="Project Title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder={t('dashboard.placeholder.titleExample')}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-200 mb-2">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder={t('dashboard.placeholder.descriptionLong')}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-neon-cyan-500/50"
              rows={4}
            />
          </div>
          <div>
            <Input
              label="URL Slug (optional)"
              value={formData.slug}
              onChange={(e) => setFormData({ ...formData, slug: slugify(e.target.value) })}
              placeholder={t('dashboard.placeholder.slug')}
            />
            <p className="text-xs text-[#c4b8d4] mt-2">
              {t('dashboard.slugHelp').replace('${slug}', formData.slug || 'your-slug')}
            </p>
          </div>
          <div className="flex gap-3 pt-4 border-t border-white/10">
            <Button type="button" variant="outline" onClick={() => setShowCreateModal(false)} className="flex-1" disabled={processing}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="bitcoin" className="flex-1" loading={processing} disabled={!formData.title}>
              {t('dashboard.createProject')}
            </Button>
          </div>
        </form>
      </Modal>

      <CreatorPreviewModal
        isOpen={showCreatorPreview}
        onClose={() => setShowCreatorPreview(false)}
        username={displayName}
        bio={profile?.bio || ''}
        lightningAddress={profile?.lightning_address || null}
        avatarUrl={profile?.avatar_url || null}
        publicProfileHref={publicProfileHref}
        projects={projects}
        wishlists={ownedWishlists}
      />

      <ConfirmDialog
        isOpen={deleteProjectId !== null}
        title={t('confirm.deleteProject.title')}
        message={t('confirm.deleteProject.message')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        variant="danger"
        loading={processing}
        onConfirm={() => deleteProjectId && handleDeleteProject(deleteProjectId)}
        onCancel={() => setDeleteProjectId(null)}
      />
    </div>
  );
}

function QuickLink({ href, icon: Icon, label }: { href: string; icon: LucideIcon; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full border border-white/10 bg-white/[0.03] text-sm text-gray-300 hover:text-white hover:border-white/20"
    >
      <Icon size={14} />
      {label}
    </Link>
  );
}

function YouSupportList({ favorites, className = '' }: { favorites: SupportedFavorite[]; className?: string }) {
  return (
    <section className={className}>
      <h2 className="font-display text-lg font-bold text-white">You support</h2>
      {favorites.length === 0 ? (
        <p className="text-sm text-[#c4b8d4] mt-1">None yet.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {favorites.map((item) => (
            <li key={item.id}>
              {item.slug ? (
                <Link
                  href={`/wishlist/${item.slug}`}
                  className="text-sm text-bitcoin-orange-300 hover:text-bitcoin-orange-200 min-h-12 inline-flex items-center"
                >
                  {item.title}
                </Link>
              ) : (
                <span className="text-sm text-gray-300">{item.title}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function LiveEmptyStart({ publicProfileHref, onCreate }: { publicProfileHref: string; onCreate: () => void }) {
  const { t, language } = useLanguage();
  const copy = fanCopy[language];
  return (
    <Card variant="glass" padding="md">
      <p className="text-[#c4b8d4] mb-5">{copy.setup}</p>
      <div className="flex flex-wrap gap-4">
        <Button variant="bitcoin" className="min-h-12" onClick={onCreate}>
          <Plus size={18} className="mr-2" />{t('dashboard.newProject')}
        </Button>
        <Link href="/settings" className="inline-flex items-center gap-2 text-neon-cyan-500 min-h-12">
          <Settings size={18} />{t('dashboard.quick.settings')}
        </Link>
        {publicProfileHref !== '/settings' && (
          <Link href={publicProfileHref} className="inline-flex items-center gap-2 text-neon-cyan-500 min-h-12">
            <ExternalLink size={18} />{copy.profile}
          </Link>
        )}
      </div>
    </Card>
  );
}

function CreatorPreviewModal({
  isOpen,
  onClose,
  username,
  bio,
  lightningAddress,
  avatarUrl,
  publicProfileHref,
  projects,
  wishlists,
}: {
  isOpen: boolean;
  onClose: () => void;
  username: string;
  bio: string;
  lightningAddress: string | null;
  avatarUrl: string | null;
  publicProfileHref: string;
  projects: Project[];
  wishlists: OwnedWishlist[];
}) {
  const { language } = useLanguage();
  const publicProjects = projects.filter((project) => project.visibility === 'public');
  const hasWallet = Boolean(lightningAddress);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Public creator preview">
      <div data-testid="creator-public-preview" className="space-y-5">
        <PreviewReadinessPanel
          username={username}
          bio={bio}
          hasWallet={hasWallet}
          publicProjects={publicProjects.length}
          wishlists={wishlists}
          publicProfileHref={publicProfileHref}
        />
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-bitcoin-orange-500/15 via-white/[0.04] to-neon-cyan-500/10 p-5">
          <div className="flex items-start gap-4">
            {avatarUrl ? <img src={avatarUrl} alt="" className="h-16 w-16 rounded-2xl object-cover border border-white/15" /> : <div className="h-16 w-16 rounded-2xl bg-bitcoin-orange-500/20 flex items-center justify-center text-2xl font-black text-white">{username[0]?.toUpperCase() || '?'}</div>}
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-bitcoin-orange-300">Supporter view</p>
              <h2 className="mt-1 text-2xl font-black text-white">@{username}</h2>
              <p className="mt-1 text-sm text-gray-300">{bio || 'Add a short creator story in Settings.'}</p>
            </div>
          </div>
          <div className={`mt-4 rounded-xl border p-3 ${hasWallet ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-amber-500/30 bg-amber-500/10'}`}>
            <p className={`text-sm font-bold ${hasWallet ? 'text-emerald-200' : 'text-amber-200'}`}>{hasWallet ? 'Ready to receive support' : 'Wallet still needed before support can work'}</p>
            <p className="mt-1 text-xs text-[#c4b8d4]">{hasWallet ? lightningAddress : 'Add a valid Lightning address in Settings. This preview will update live.'}</p>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-3 mb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#c4b8d4]">What supporters see</h3>
            <span className="text-xs text-[#c4b8d4]">{publicProjects.length} public project(s)</span>
          </div>
          <div className="grid gap-2">
            {publicProjects.length > 0 ? publicProjects.map((project) => <div key={project.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3"><div className="flex items-center justify-between gap-3"><p className="font-bold text-white truncate">{project.title}</p><VisibilityBadge visibility={project.visibility} /></div><p className="mt-1 text-xs text-[#c4b8d4] line-clamp-2">{project.description || 'No public description yet.'}</p></div>) : <p className="rounded-xl border border-dashed border-white/15 p-4 text-sm text-[#c4b8d4]">{fanCopy[language].publish}</p>}
            {wishlists.slice(0, 3).map((wishlist) => <div key={wishlist.id} className="rounded-xl border border-white/10 bg-black/20 p-3"><div className="flex items-center justify-between gap-3"><p className="font-bold text-white truncate">{wishlist.title}</p><VisibilityBadge visibility={wishlist.visibility} /></div><p className="mt-1 text-xs text-[#c4b8d4]">{wishlist.total_sats_goal > 0 ? `${formatPreviewSats(wishlist.total_sats_goal)} sats goal` : 'No funding goal yet'}</p></div>)}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
          <Link href={publicProfileHref} className="w-full"><Button variant="bitcoin" className="w-full min-h-[48px]"><ExternalLink size={16} className="mr-2" />{publicProfileHref === SAMPLE_PROFILE ? 'Open sample profile' : 'Open public profile'}</Button></Link>
          <Button type="button" variant="outline" onClick={onClose} className="w-full min-h-[44px]">Back to editing</Button>
        </div>
      </div>
    </Modal>
  );
}

function formatPreviewSats(sats: number): string {
  return new Intl.NumberFormat().format(sats);
}

function FollowCover({ src, fallback }: { src: string | null; fallback: ReactNode }) {
  if (src) {
    return <div className="w-full h-28 bg-cover bg-center" style={{ backgroundImage: `url(${src})` }} />;
  }
  return <div className="w-full h-28 bg-charcoal-900 flex items-center justify-center">{fallback}</div>;
}

function ProjectCard({
  project,
  editing,
  editFormData,
  processing,
  onPreview,
  t,
  onImageUrl,
  onFile,
  onEdit,
  onCancelEdit,
  onSaveEdit,
  onDelete,
  onEditChange,
}: {
  project: Project;
  editing: boolean;
  editFormData: { title: string; description: string; visibility: 'public' | 'private' | 'draft' } | null;
  processing: boolean;
  onPreview: () => void;
  t: (key: string) => string;
  onImageUrl: (url: string) => void;
  onFile: (file: File | null) => void;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onDelete: () => void;
  onEditChange: (next: { title: string; description: string; visibility: 'public' | 'private' | 'draft' }) => void;
}) {
  return (
    <Card variant="glass" className="overflow-hidden group">
      <div className="relative h-40 overflow-hidden">
        <CoverImageUpload
          currentUrl={project.background_url}
          onImageUrl={onImageUrl}
          onFile={onFile}
          disabled={processing}
          compact
          className="h-40"
        />
        <div className="absolute top-3 right-3 z-20 pointer-events-none">
          <VisibilityBadge visibility={project.visibility} />
        </div>
      </div>

      <div className="p-5">
        {editing && editFormData ? (
          <div className="space-y-3">
            <Input
              value={editFormData.title}
              onChange={(e) => onEditChange({ ...editFormData, title: e.target.value })}
              placeholder={t('dashboard.placeholder.title')}
            />
            <textarea
              value={editFormData.description}
              onChange={(e) => onEditChange({ ...editFormData, description: e.target.value })}
              placeholder={t('dashboard.placeholder.description')}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-neon-cyan-500/50"
              rows={3}
            />
            <select
              value={editFormData.visibility}
              onChange={(e) =>
                onEditChange({ ...editFormData, visibility: e.target.value as Project['visibility'] })
              }
              className="w-full px-4 py-3 bg-charcoal-900 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-neon-cyan-500/50"
            >
              <option value="draft">Draft — only you</option>
              <option value="private">Private — link only</option>
              <option value="public">Public — listed on Explore</option>
            </select>
            <p className="text-xs text-[#c4b8d4]">{visibilitySentence(editFormData.visibility)}</p>
            <div className="flex gap-2 pt-1">
              <Button onClick={onSaveEdit} variant="bitcoin" className="flex-1" loading={processing}>
                Save
              </Button>
              <Button variant="outline" onClick={onCancelEdit} className="flex-1" disabled={processing}>
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-xs text-[#c4b8d4] mb-3">{visibilitySentence(project.visibility)}</p>
            <h3 className="text-lg font-bold text-white mb-1 line-clamp-1">{project.title}</h3>
            <p className="text-[#c4b8d4] text-sm line-clamp-2 leading-relaxed min-h-[2.5rem]">
              {project.description || t('dashboard.noDescription')}
            </p>
            <p className="text-xs text-[#c4b8d4] mt-3 mb-4">
              {project.wishlist_count ?? 0} {t('dashboard.wishlistsCount')}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href={`/project/${project.slug}`} className="flex-1 min-w-[8rem]">
                <Button variant="bitcoin" className="w-full">
                  <Settings size={16} className="mr-1.5" />
                  {t('dashboard.manage')}
                </Button>
              </Link>
              <Button variant="outline" className="flex-1 min-w-[8rem]" onClick={onPreview}>
                <ExternalLink size={16} className="mr-1.5" />
                Preview as public
              </Button>
              <Button variant="outline" onClick={onEdit} aria-label={t('dashboard.editAria')} className="min-w-[44px] px-3">
                <Edit size={16} />
              </Button>
              <Button
                variant="outline"
                onClick={onDelete}
                aria-label={t('dashboard.deleteAria')}
                className="min-w-[44px] px-3 hover:text-red-400 hover:border-red-500/40"
              >
                <Trash2 size={16} />
              </Button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}