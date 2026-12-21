import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ExplorePage } from '../ExplorePage';
import FanHome from '../FanHome';

const session = vi.hoisted(() => ({ user: { id: 'fan-id' }, profile: null, isDemoUser: false }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => session }));
vi.mock('../../contexts/LanguageContext', () => ({ useLanguage: () => ({ language: 'en', t: (s: string) => s }) }));
vi.mock('../../components/PageMeta', () => ({ PageMeta: () => null }));
vi.mock('../../lib/supabase', async () => {
  const { createClient } = await import('@supabase/supabase-js');
  return {
    supabase: createClient('https://test.invalid', 'test', { auth: { persistSession: false }, global: {
      fetch: (url, options) => fetch(url, options),
    } }),
    asRows: (rows: unknown) => rows ?? [], isSupabaseConfigured: () => true,
  };
});

const creator = { id: 'creator-id', username: 'test', bio: 'Clay' };
const created_at = '2026-01-01T00:00:00Z';
const post = { id: 'post-id', visibility: 'public', created_at, caption: 'Porcelain' };
afterEach(() => { cleanup(); vi.unstubAllGlobals(); session.isDemoUser = false; });

it('requests a public inner join, searches and links directly to the creator', async () => {
  const request = vi.fn(async () => Response.json([{ ...creator, posts: [post] }]));
  vi.stubGlobal('fetch', request);
  render(<MemoryRouter><ExplorePage /></MemoryRouter>);
  expect(await screen.findByRole('link', { name: /Porcelain/ })).toHaveAttribute('href', '/u/test');
  const params = new URL(String(request.mock.calls.flat()[0])).searchParams;
  expect(params.get('select')).toContain('posts!inner');
  expect(params.get('posts.visibility')).toBe('eq.public');
  expect(params.get('posts.limit')).toBe('1');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'no match' } });
  expect(screen.getByRole('status')).toHaveTextContent('No creators match');
});

  it('filters to creators with public video posts without requesting original paths', async () => {
    const request = vi.fn(async () => Response.json([{ ...creator, posts: [post] }]));
    vi.stubGlobal('fetch', request);
    render(<MemoryRouter initialEntries={['/explore?videos=1']}><ExplorePage /></MemoryRouter>);
    expect(await screen.findByRole('link', { name: /Porcelain/ })).toHaveAttribute('href', '/u/test');
    const params = new URL(String(request.mock.calls.flat()[0])).searchParams;
    expect(params.get('posts.is_video')).toBe('eq.true');
    expect(params.get('posts.visibility')).toBe('eq.public');
    expect(params.get('select')).not.toContain('media_path');
  });

it('distinguishes a failed discovery read from a genuinely empty directory', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({}, { status: 403 })).mockResolvedValueOnce(Response.json([])));
  render(<MemoryRouter><ExplorePage /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: /Try again/ }));
  expect(await screen.findByText('No public posts yet')).toBeVisible();
  expect(screen.queryByRole('searchbox')).toBeNull();
});

it('scopes invoice and feed requests to the current fan and links to the inbox', async () => {
  const requests: URL[] = [];
  vi.stubGlobal('fetch', async (input: string) => {
    const url = new URL(input);
    requests.push(url);
    if (url.pathname.endsWith('profiles')) return Response.json([{ ...creator, posts: [post] }]);
    if (url.pathname.endsWith('post_unlocks')) return Response.json([{ invoice_id: 'invoice-test', price_sats: 1234, created_at }]);
    if (url.searchParams.has('invoice_id')) return Response.json([]);
    return Response.json([{ creator, status: 'active', active_until: null }]);
  });
  render(<MemoryRouter><FanHome /></MemoryRouter>);
  expect(await screen.findByText('Porcelain')).toBeVisible();
  expect(await screen.findByText('invoice-test')).toBeVisible();
  expect(screen.getByText('1,234 sats')).toBeVisible();
  expect(screen.getByRole('link', { name: 'nav.messages' })).toHaveAttribute('href', '/messages');
  for (const url of requests) {
    const filter = url.pathname.endsWith('profiles') ? 'id' : url.pathname.endsWith('post_unlocks') ? 'user_id' : 'subscriber_id';
    expect(url.searchParams.get(filter)).toBe(filter === 'id' ? 'in.(creator-id)' : 'eq.fan-id');
  }
});

it('never reads private data in demo mode', () => {
  session.isDemoUser = true;
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  render(<MemoryRouter><FanHome /></MemoryRouter>);
  expect(screen.getByRole('link', { name: 'View demo' })).toHaveAttribute('href', '/demo');
  expect(request).not.toHaveBeenCalled();
});
