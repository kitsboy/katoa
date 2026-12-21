import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider, useLanguage } from '../../contexts/LanguageContext';
import { PublishedFeed } from '../PublishedFeed';

const { rpc, download } = vi.hoisted(() => ({ rpc: vi.fn(), download: vi.fn() }));
vi.mock('../../lib/supabase', () => ({ isSupabaseConfigured: () => true, supabase: { rpc, storage: { from: () => ({ download }) } } }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('../../lib/useCreatorEngagement', () => ({ useCreatorEngagement: () => ({}) }));

afterEach(() => { cleanup(); history.replaceState(null, '', '/'); localStorage.clear(); vi.clearAllMocks(); });

it('renders a priced caption but never requests a locked original', async () => {
  rpc.mockResolvedValue({data: [{id:'one',caption:'First light',media_path:null,visibility:'ppv',price_sats:250,created_at:'2026-01-01'}]});
  const { container } = render(<LanguageProvider><PublishedFeed creatorId="creator" /></LanguageProvider>);
  expect(await screen.findByText('First light')).toBeTruthy();
  expect(screen.getByText('250 sats')).toBeTruthy();
  expect(container.querySelector('img,video,source')).toBeNull();
  expect(download).not.toHaveBeenCalled();
});

function Picker() {
  const { language, setLanguage } = useLanguage();
  return <button onClick={() => setLanguage('ja')}>{language}</button>;
}

it('lets the reader change the locale of a shared link while preserving its destination', () => {
  history.replaceState(null, '', '/?lang=fr&tab=posts#intro');
  render(<LanguageProvider><Picker /></LanguageProvider>);
  fireEvent.click(screen.getByText('fr'));
  expect(document.documentElement.lang).toBe('ja');
  expect(location.search).toBe('?lang=ja&tab=posts');
  expect(location.hash).toBe('#intro');
});
