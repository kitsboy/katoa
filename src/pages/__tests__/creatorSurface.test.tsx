// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { CreatorProfilePage } from '../CreatorProfilePage';
import { WishlistRoutePage } from '../WishlistRoutePage';

vi.mock('../../contexts/LanguageContext', () => ({ useLanguage: () => ({ language: 'en', t: (k: string) => k }) }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('../../components/Toast', () => {
  const toast = vi.fn();
  return { useToast: () => ({ toast }) };
});
vi.mock('../../components/PublishedFeed', () => ({ PublishedFeed: ({ creatorId }: { creatorId: string }) => <p>{creatorId}</p> }));
vi.mock('../../lib/supabase', () => ({ isSupabaseConfigured: () => false, supabase: {} }));
vi.mock('../creatorPublic', () => ({ readPublicCreator: async (name: string) => name === 'artist' ? {
  id: 'profile-id', username: name, bio: 'My work', wishlists: [{ id: 'list', slug: 'studio', title: 'Studio' }],
} : null }));

afterEach(cleanup);
function visit(path: string) {
  render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/u/:username" element={<CreatorProfilePage />} />
    <Route path="/wishlist/:slug" element={<WishlistRoutePage />} />
  </Routes></MemoryRouter>);
}

it('never substitutes a sample creator or wishlist on live routes', async () => {
  const { readPublicCreator } = await vi.importActual<typeof import('../creatorPublic')>('../creatorPublic');
  expect(await readPublicCreator('luna_vip')).toBeNull();
  visit('/u/luna_vip');
  await screen.findByText('creator.profileNotFound');
  cleanup();
  visit('/wishlist/luna-exclusive-videos');
  await screen.findByText('wishlist.notFound');
});

it('binds posts to the creator, gates unavailable actions and links the public list', async () => {
  visit('/u/artist');
  await screen.findByText('profile-id');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Follow' }).hasAttribute('disabled')).toBe(false));
  expect(screen.queryByText('creator.tip')).toBeNull();
  expect(screen.queryByText('creator.subscribe')).toBeNull();
  expect(screen.queryByText('nav.messages')).toBeNull();
  fireEvent.click(screen.getByText('creator.wishlists'));
  expect(screen.getByText('Studio').closest('a')?.getAttribute('href')).toBe('/wishlist/studio');
  expect(screen.queryByText('profile-id')).toBeNull();
});