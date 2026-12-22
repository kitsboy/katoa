import { collection, type Edition } from '../data/demoFilms';
import type { Project as DbProject, Visibility } from '../types/database';
import { DEMO_USER_ID } from './demoAuth';
import { getStorage, setStorage, STORAGE_KEYS } from './storage';

export type DemoProject = DbProject & {
  wishlist_count?: number;
  settings?: Record<string, unknown>;
};

export type DemoWishlistItem = {
  id: string;
  title: string;
  description: string;
  price_sats: number;
  sats_raised: number;
  product_url: string;
  merchant: string;
  image_url: string;
  is_funded: boolean;
  sort_order: number;
};

export type DemoWishlist = {
  id: string;
  project_id: string;
  title: string;
  description: string;
  slug: string;
  visibility: Visibility;
  total_sats_raised: number;
  total_sats_goal: number;
  created_at: string;
  items: DemoWishlistItem[];
};

export function projectSlugFor(film: Edition) {
  return film.reel === 'luna' ? 'studio-drops' : film.reel === 'skate' ? 'skate-colombia' : film.slug;
}
export function filmLink(slug?: string) {
  const film = collection.find((f) => projectSlugFor(f) === slug || f.slug === slug);
  return film ? `/demo?wishlist=${film.slug}` : '/demo';
}
export const DEMO_SEED_PROJECTS: DemoProject[] = [...collection]
  .sort((a, b) => Number(b.reel === 'skate') - Number(a.reel === 'skate'))
  .map((f) => ({
    id: `demo-proj-${f.reel === 'luna' ? 'studio' : f.reel}`,
    creator_id: DEMO_USER_ID,
    title: f.reel === 'luna' ? 'Studio drops' : f.reel === 'skate' ? 'Skate Colombia' : f.title,
    slug: projectSlugFor(f),
    description: f.description,
    background_url: f.cover_image,
    wallet_address: null,
    lightning_address: null,
    nostr_pubkey: null,
    visibility: f.reel === 'luna' ? 'draft' : 'public',
    created_at: '2026-12-21T00:00:00Z',
    wishlist_count: f.lines.length,
  }));
export const DEMO_PROJECT_SLUGS = DEMO_SEED_PROJECTS.map((p) => p.slug);

export function seedWishlistsForSlug(projectId: string, slug: string): DemoWishlist[] {
  const film = collection.find((f) => projectSlugFor(f) === slug);
  const project = DEMO_SEED_PROJECTS.find((p) => p.slug === slug && p.id === projectId);
  if (!film || !project) return [];
  let remaining = film.raised;
  return film.lines.map(([title, description, price_sats], i) => {
    const sats_raised = Math.min(price_sats, remaining);
    remaining -= sats_raised;
    const id = `${projectId}-${i + 1}`;
    return {
      id,
      project_id: projectId,
      title,
      description,
      slug: `${slug}-${i + 1}`,
      visibility: project.visibility,
      total_sats_raised: sats_raised,
      total_sats_goal: price_sats,
      created_at: project.created_at,
      items: [
        {
          id: `${id}-line`,
          title,
          description,
          price_sats,
          sats_raised,
          product_url: '',
          merchant: 'Demo',
          image_url: `/reels/${film.reel}${i % 3}.webp`,
          is_funded: sats_raised === price_sats,
          sort_order: i,
        },
      ],
    };
  });
}

export function getDemoProjects(): DemoProject[] {
  const stored = getStorage<DemoProject[]>(STORAGE_KEYS.demoDashboardProjects, []);
  if (stored.length > 0) return stored;
  setStorage(STORAGE_KEYS.demoDashboardProjects, DEMO_SEED_PROJECTS);
  return DEMO_SEED_PROJECTS;
}

export function persistDemoProjects(next: DemoProject[]): void {
  setStorage(STORAGE_KEYS.demoDashboardProjects, next);
}

export function findDemoProjectBySlug(slug: string): DemoProject | null {
  return getDemoProjects().find((p) => p.slug === slug) ?? null;
}

export function upsertDemoProject(project: DemoProject): DemoProject {
  const list = getDemoProjects();
  const idx = list.findIndex((p) => p.id === project.id);
  const next =
    idx >= 0 ? list.map((p) => (p.id === project.id ? { ...p, ...project } : p)) : [...list, project];
  persistDemoProjects(next);
  return project;
}

function getWishlistsStore(): Record<string, DemoWishlist[]> {
  return getStorage<Record<string, DemoWishlist[]>>(STORAGE_KEYS.demoProjectWishlists, {});
}

function persistWishlistsStore(store: Record<string, DemoWishlist[]>): void {
  setStorage(STORAGE_KEYS.demoProjectWishlists, store);
}

function syncWishlistCount(projectId: string, count: number) {
  persistDemoProjects(
    getDemoProjects().map((p) => (p.id === projectId ? { ...p, wishlist_count: count } : p)),
  );
}

export function getDemoWishlistsForProject(projectId: string, projectSlug: string): DemoWishlist[] {
  const store = getWishlistsStore();
  if (Object.prototype.hasOwnProperty.call(store, projectId)) {
    return store[projectId] ?? [];
  }
  const seeded = seedWishlistsForSlug(projectId, projectSlug);
  store[projectId] = seeded;
  persistWishlistsStore(store);
  syncWishlistCount(projectId, seeded.length);
  return seeded;
}

export function setDemoWishlistsForProject(projectId: string, wishlists: DemoWishlist[]): DemoWishlist[] {
  const store = getWishlistsStore();
  store[projectId] = wishlists;
  persistWishlistsStore(store);
  syncWishlistCount(projectId, wishlists.length);
  return wishlists;
}
