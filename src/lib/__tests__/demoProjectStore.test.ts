import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { collection } from '../../data/demoFilms';
import { STORAGE_KEYS } from '../storage';
import {
  DEMO_PROJECT_SLUGS,
  DEMO_SEED_PROJECTS,
  findDemoProjectBySlug,
  getDemoWishlistsForProject,
  seedWishlistsForSlug,
  setDemoWishlistsForProject,
} from '../demoProjectStore';

describe('demoProjectStore', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('exposes the demo wishlists storage key', () => {
    expect(STORAGE_KEYS.demoProjectWishlists).toBe('katoa_demo_project_wishlists');
  });

  it('keeps both legacy URLs and a balanced editor for every film', () => {
    expect(DEMO_PROJECT_SLUGS).toEqual(
      expect.arrayContaining([
        'skate-colombia',
        'studio-drops',
        'tideline',
        'first-pour',
        'earth-to-table',
        'above-the-tree-line',
      ]),
    );
    expect(new Set(DEMO_PROJECT_SLUGS).size).toBe(collection.length);
    for (const project of DEMO_SEED_PROJECTS) {
      const film = collection.find((f) => f.cover_image === project.background_url)!;
      const rows = seedWishlistsForSlug(project.id, project.slug);
      expect(rows.length).toBe(film.lines.length);
      expect(rows.reduce((sum, w) => sum + w.total_sats_goal, 0)).toBe(film.total_sats_goal);
      expect(rows.reduce((sum, w) => sum + w.total_sats_raised, 0)).toBe(film.raised);
      expect(rows.every((w) => w.visibility === (project.slug === 'studio-drops' ? 'draft' : 'public'))).toBe(
        true,
      );
      expect(rows.every((w) => w.total_sats_raised <= w.total_sats_goal)).toBe(true);
      expect(film.levels.every((s, i) => s > 0 && (!i || s > film.levels[i - 1]))).toBe(true);
    }
    expect(seedWishlistsForSlug('demo-proj-studio', 'studio-drops')[0].title).toBe('Studio Session — Vol. 3');
    expect(seedWishlistsForSlug('demo-proj-skate', 'skate-colombia')[0].title).toBe('Portable ramps');
  });

  it('finds seed projects by slug and persists wishlists locally', () => {
    const skate = findDemoProjectBySlug('skate-colombia');
    expect(skate?.title).toBe('Skate Colombia');

    const list = getDemoWishlistsForProject(skate!.id, skate!.slug);
    expect(list.length).toBeGreaterThan(0);

    const next = list.slice(1);
    setDemoWishlistsForProject(skate!.id, next);
    expect(getDemoWishlistsForProject(skate!.id, skate!.slug)).toHaveLength(next.length);
  });
});
