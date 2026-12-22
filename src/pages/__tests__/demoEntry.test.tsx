import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DemoPage } from '../DemoPage';

const auth = { user: null as null | { id: string }, canUseDemoAuth: true, signInAsDemo: vi.fn() };
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../contexts/CurrencyContext', () => ({ CURRENCY_OPTIONS: [], useCurrency: () => ({ satsToDisplay: String, formatPerUnitBitcoinPrice: String }) }));
vi.mock('../../contexts/LanguageContext', () => ({ languageNames: {}, useLanguage: () => ({ language: 'en' }) }));
vi.mock('../../components/PageMeta', () => ({ PageMeta: () => null }));
vi.mock('../../components/DemoCreator', () => ({ DemoTips: () => null, demoAction: '' }));
vi.mock('../../components/DemoPreviewBadge', () => ({ DemoPreviewBadge: () => null }));

function open(path = '/demo') {
  render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/demo/*" element={<DemoPage />} />
    <Route path="/dashboard" element={<h1>Dashboard reached</h1>} />
  </Routes></MemoryRouter>);
}
const button = { name: /demo dashboard/i };
afterEach(() => { vi.restoreAllMocks(); });
beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  auth.user = null;
  auth.canUseDemoAuth = true;
  auth.signInAsDemo.mockReset();
});
it('keeps demo entry on the Cloudflare canonical directory URL', () => {
  open('/demo/');
  expect(screen.getByRole('button', button)).toBeVisible();
});
it('only enters after an explicit successful demo request', async () => {
  auth.signInAsDemo.mockResolvedValue({ error: null });
  open();
  expect(auth.signInAsDemo).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', button));
  expect(await screen.findByText('Dashboard reached')).toBeVisible();
  expect(auth.signInAsDemo).toHaveBeenCalledOnce();
});
it('stays on the demo if local sign-in fails', async () => {
  auth.signInAsDemo.mockResolvedValue({ error: new Error() });
  open();
  fireEvent.click(screen.getByRole('button', button));
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(screen.queryByText('Dashboard reached')).toBeNull();
});
it.each(['disabled', 'signed in', 'alias'])('hides the entry: %s', scenario => {
  auth.canUseDemoAuth = scenario !== 'disabled';
  if (scenario === 'signed in') auth.user = { id: 'live' };
  open(scenario === 'alias' ? '/demo/test' : '/demo');
  expect(screen.getByText('Meet Luna')).toBeVisible();
  expect(screen.queryByRole('button', button)).toBeNull();
});
