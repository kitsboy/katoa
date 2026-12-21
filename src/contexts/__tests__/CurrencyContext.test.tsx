import { act, cleanup, fireEvent, render, screen, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CurrencySelector } from '../../components/CurrencySelector';
import { SatsDisplay } from '../../components/SatsDisplay';
import { FooterBitcoinStrip } from '../../components/FooterBitcoinStrip';
import type { ReactNode } from 'react';
import { CurrencyProvider, useCurrency } from '../CurrencyContext';
import { LanguageProvider, useLanguage } from '../LanguageContext';

// Coinbase BTC snapshot, 2026-12-21 22:14:49 UTC. No network in tests.
const rates = { USD: '44928.83', EUR: '41997.85', GBP: '35195.94', JPY: '7262011.531943333334830961', BRL: '253539.378200666665169039', CAD: '64584.2945484', RON: '224577.87544' };
const request = vi.fn();
function wrapper({ children }: { children: ReactNode }) {
  return <LanguageProvider><CurrencyProvider>{children}</CurrencyProvider></LanguageProvider>;
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', request.mockReset().mockImplementation(async () => Response.json({ data: { currency: 'BTC', rates } })));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); });

async function loadedCurrency() {
  const { result } = renderHook(() => ({ ...useCurrency(), ...useLanguage() }), { wrapper });
  await waitFor(() => expect(result.current.loading).toBe(false));
  return result;
}

describe('CurrencyProvider', () => {
  it('converts every direct BTC pair both ways, with localized ISO precision', async () => {
    localStorage.setItem('katoa-currency', 'RIA');
    const result = await loadedCurrency();
    expect(result.current.displayCurrency).toBe('RON');
    act(() => result.current.setLanguage('de'));
    for (const code of Object.keys(rates) as (keyof typeof rates)[]) {
      const rate = Number(rates[code]);
      act(() => result.current.setDisplayCurrency(code));
      expect(result.current.btcPriceForCurrency(code)).toBe(rate);
      expect(result.current.fiatToSats(rate, code)).toBe(100_000_000);
      const format = new Intl.NumberFormat('de', { style: 'currency', currency: code });
      expect(result.current.formatPerUnitBitcoinPrice(code)).toBe(format.format(rate));
      expect(result.current.satsToDisplay(50_000_000)).toBe(format.format(rate / 2));
    }
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('keeps native units without a quote and never treats fiat as sats', async () => {
    request.mockRejectedValue(new Error('offline'));
    const result = await loadedCurrency();
    expect(result.current.error).toBe(true);
    expect(result.current.formatPerUnitBitcoinPrice('BTC')).toBe('₿1');
    expect(result.current.formatPerUnitBitcoinPrice('SATS')).toBe('100,000,000 sats');
    expect(result.current.formatPerUnitBitcoinPrice('USD')).toBe('—');
    expect(result.current.fiatToSats(1, 'BTC')).toBe(100_000_000);
    expect(result.current.fiatToSats(1, 'EUR')).toBeNull();
  });

  it('refreshes automatically, marks failed refreshes stale and recovers on retry', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(useCurrency, { wrapper });
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(result.current.btcUsdPrice).toBe(Number(rates.USD));
    request.mockRejectedValueOnce(new Error()).mockRejectedValueOnce(new Error());
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(result.current.stale).toBe(true);
    expect(result.current.fiatToSats(1, 'USD')).toBeNull();
    expect(result.current.btcUsdPrice).toBe(Number(rates.USD));
    await act(async () => { await result.current.refresh(); });
    expect(result.current.stale).toBe(false);
    expect(result.current.error).toBe(false);
  });
});
it('shares a localized quote across selection, sat estimates, footer and manual refresh', async () => {
  localStorage.setItem('katoa-language', 'de');
  render(<><CurrencySelector /><SatsDisplay sats={50_000_000} /><FooterBitcoinStrip /></>, { wrapper });
  fireEvent.change(screen.getByRole('combobox', { name: 'Währung' }), { target: { value: 'EUR' } });
  await screen.findByText('Live');
  expect(screen.getByRole('status')).toHaveTextContent('BTC/EUR');
  expect(screen.getByRole('status')).toHaveTextContent('41.997,85 €');
  expect(screen.getByText(/≈ 20.998,93/)).toBeVisible();
  request.mockRejectedValue(new Error('offline'));
  fireEvent.click(screen.getByRole('button', { name: 'Kurs aktualisieren' }));
  await screen.findByText('Veralteter Kurs');
  expect(screen.getByText(/≈ 20.998,93/)).toHaveTextContent('Veralteter Kurs');
});
