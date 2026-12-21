import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../contexts/LanguageContext';
import { accountCopy } from '../../i18n/accountCopy';
import { SettingsPage } from '../SettingsPage';

const auth = vi.hoisted(() => ({
  user: { id: 'local' }, profile: { id: 'local', username: 'saved' },
  updateProfile: async () => ({ error: { code: '23505' } }),
}));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../lib/supabase', () => ({ isSupabaseConfigured: () => false, supabase: {} }));
vi.mock('../../components/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('../../components/ReferralLinkGenerator', () => ({ ReferralLinkGenerator: () => null }));
vi.mock('../../components/CurrencySelector', () => ({ CurrencySelector: () => null }));

it('keeps links on the saved handle through a failed rename and renders one dashboard control', async () => {
  render(<MemoryRouter><LanguageProvider><SettingsPage /></LanguageProvider></MemoryRouter>);
  const field = screen.getByDisplayValue('saved');
  fireEvent.change(field, { target: { value: 'draft' } });
  expect(screen.getByText(accountCopy.en.savedLinks)).toBeVisible();
  fireEvent.submit(field.closest('form')!);
  await screen.findByText(accountCopy.en.taken);
  expect(screen.getByRole('link', { name: /Public profile/ })).toHaveAttribute('href', '/u/saved');
  expect(field).toHaveValue('draft');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Projects' })); });
  const link = screen.getByRole('link', { name: 'Open Dashboard' });
  expect(link).toHaveAttribute('href', '/dashboard');
  expect(link.querySelector('button')).toBeNull();
});
