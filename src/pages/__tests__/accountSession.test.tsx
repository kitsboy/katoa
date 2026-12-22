import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../../contexts/AuthContext';
import { LanguageProvider } from '../../contexts/LanguageContext';
import { AuthPage } from '../AuthPage';

const db = vi.hoisted(() => ({ read: vi.fn(), insert: vi.fn(), signup: vi.fn(), events: vi.fn() }));
vi.mock('../../lib/supabase', () => ({
  isSupabaseConfigured: () => true, asRow: (value: unknown) => value,
  supabase: {
    auth: { onAuthStateChange: db.events, signUp: db.signup, getSession: async () => ({ data: { session: null } }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: db.read }) }), insert: db.insert }),
  },
}));
const session = (id: string, user_metadata = {}, provider = 'email') => ({
  user: { id, user_metadata, app_metadata: { provider }, email: 'private@example.org' },
});
const emit = (value: ReturnType<typeof session> | null) => act(() => { db.events.mock.calls[0][0]('SIGNED_IN', value); });
function Probe() {
  const { profile, signUp } = useAuth();
  return <button onClick={() => signUp('private@example.org', 'test-only', ' chosen ')}>{profile?.username ?? 'empty'}</button>;
}
beforeEach(() => {
  vi.resetAllMocks();
  db.events.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
  db.insert.mockResolvedValue({ error: null });
  db.read.mockResolvedValue({ data: null });
});
it('waits for a confirmed session and recovers the selected name from metadata', async () => {
  db.signup.mockResolvedValue({ data: { user: { id: 'A' }, session: null } });
  render(<AuthProvider><Probe /></AuthProvider>);
  await act(async () => { fireEvent.click(screen.getByRole('button')); });
  expect(db.insert).not.toHaveBeenCalled();
  expect(db.signup.mock.calls[0][0].options.data.username).toBe('chosen');
  db.read.mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({ data: { id: 'A', username: 'chosen' } });
  emit(session('A', db.signup.mock.calls[0][0].options.data));
  await screen.findByText('chosen');
  expect(db.insert).toHaveBeenCalledWith({ id: 'A', username: 'chosen' });
});
it('never treats a failed read as a missing profile', async () => {
  db.read.mockResolvedValueOnce({ data: null, error: { code: '42501' } });
  render(<AuthProvider><Probe /></AuthProvider>);
  await act(async () => { db.events.mock.calls[0][0]('INITIAL_SESSION', session('A')); });
  expect(db.read).toHaveBeenCalledTimes(1);
  expect(db.insert).not.toHaveBeenCalled();
});
it('recovers OAuth profiles without email or display name, retrying collisions', async () => {
  db.insert.mockResolvedValueOnce({ error: { code: '23505' } });
  render(<AuthProvider><Probe /></AuthProvider>);
  emit(session('B', { name: 'Private Name', username: 'private' }, 'google'));
  await waitFor(() => expect(db.insert).toHaveBeenCalledTimes(2));
  const names = db.insert.mock.calls.map(([row]) => row.username);
  expect(names[0]).not.toBe(names[1]);
  for (const name of names) expect(name).not.toMatch(/private|@/i);
});
it('adopts a concurrently created row and ignores a previous session’s late read', async () => {
  let finish!: (result: unknown) => void;
  db.read.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({ data: { id: 'B', username: 'existing' } });
  db.insert.mockResolvedValueOnce({ error: { code: '23505' } });
  render(<AuthProvider><Probe /></AuthProvider>);
  emit(session('A'));
  await waitFor(() => expect(db.read).toHaveBeenCalled());
  emit(session('B'));
  await screen.findByText('existing');
  await act(async () => finish({ data: null }));
  expect(db.insert).toHaveBeenCalledTimes(1);
  expect(screen.getByText('existing')).toBeVisible();
  emit(null);
  expect(screen.getByText('empty')).toBeVisible();
});
function Controls() {
  const navigate = useNavigate();
  const { search } = useLocation();
  return <button onClick={() => navigate('?mode=signup&next=/settings')}>{search}</button>;
}
it('follows query navigation, clears passwords and retains next on tab changes', () => {
  render(<MemoryRouter initialEntries={['/auth?mode=signin']}><LanguageProvider><AuthProvider><Controls /><AuthPage /></AuthProvider></LanguageProvider></MemoryRouter>);
  emit(null);
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
  fireEvent.click(screen.getByText('?mode=signin'));
  expect(screen.getByLabelText('Username')).toBeVisible();
  expect(screen.getByLabelText('Password')).toHaveValue('');
  fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
  expect(screen.getByText(/mode=signin.*next=(%2F|\/)settings/)).toBeVisible();
});
