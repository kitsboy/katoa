import { AccountDestination } from '../AccountDestination';
import { accountCopy } from '../../i18n/accountCopy';
import { destinationError } from '../accountValidation';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../contexts/LanguageContext';
import { AuthPage } from '../AuthPage';

vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ session: null, loading: false }) }));
vi.mock('../../lib/supabase', () => ({ isSupabaseConfigured: () => false, supabase: {} }));

function open(path = '/auth') {
  render(<MemoryRouter initialEntries={[path]}><LanguageProvider><AuthPage /></LanguageProvider></MemoryRouter>);
}

describe('signed-out account access', () => {
  it('clears and masks the password when switching modes', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign Up' }));
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'new-password');
    expect(screen.getByRole('link', { name: 'Terms' })).toBeVisible();
  });
  it('never offers password changes from a recovery query without a session', () => {
    open('/auth?recovery=1');
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/new link/i);
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(screen.getByLabelText('Email')).toBeInvalid();
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(screen.getByLabelText('Password')).toBeVisible();
  });
  it('reports a missing signer without opening a session', () => {
    open('/auth?mode=signin');
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Nostr' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Install a Nostr extension/);
  });
});

it('keeps account copy aligned across all seven locales', () => {
  expect(Object.keys(accountCopy).sort()).toEqual(['de', 'en', 'es', 'fr', 'ja', 'pt', 'zh']);
  for (const copy of Object.values(accountCopy)) {
    expect(Object.keys(copy).sort()).toEqual(Object.keys(accountCopy.en).sort());
    expect(Object.values(copy).every(value => value.trim())).toBe(true);
  }
});

it('does not display arbitrary callback text', () => {
  open('/auth?error=denied&error_description=untrusted');
  expect(screen.getByRole('alert')).toHaveTextContent(accountCopy.en.failed);
  expect(screen.queryByText(/untrusted/)).not.toBeInTheDocument();
});

describe('public profile destinations', () => {
  it('rejects incomplete public keys and placeholder destinations', () => {
    expect(destinationError('nostr', 'npub1' + 'x'.repeat(58))).toBe('keyError');
    expect(destinationError('lightning', 'lightning:placeholder@example.com')).toBe('lnError');
    expect(destinationError('lightning', '  ')).toBeNull();
  });
  it.each(['lightning', 'nostr'] as const)('associates %s errors and hints with the field', kind => {
    const view = (value: string) => <LanguageProvider><AccountDestination kind={kind} value={value} onChange={() => undefined} /></LanguageProvider>;
    const { rerender } = render(view('invalid'));
    const field = screen.getByRole('textbox');
    expect(field).toHaveAccessibleName();
    expect(field).toHaveAttribute('autocomplete', 'off');
    expect(field).toHaveAttribute('spellcheck', 'false');
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription(screen.getByRole('alert').textContent ?? '');
    rerender(view(''));
    expect(field).toBeValid();
    expect(field).toHaveAccessibleDescription();
  });
});
