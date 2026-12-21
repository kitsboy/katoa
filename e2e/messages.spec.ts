import { test, expect } from '@playwright/test';

/**
 * Smoke: /messages opt-in UI is present and usable without NIP-07.
 */
test.describe('/messages opt-in', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('katoa_changelog_seen', JSON.stringify('1.1.0')));
    await page.goto('/messages');
    await expect(page.getByRole('status').filter({ hasText: 'Install a Nostr extension' })).toBeVisible();
  });

  test('shows private messages page with opt-in checkbox', async ({ page }) => {
    const optIn = page.getByTestId('messages-opt-in');
    await expect(optIn).toBeVisible({ timeout: 20_000 });
    const compose = page.getByRole('form', { name: 'Compose message' });
    await expect(compose).toHaveCount(0);
    await expect(optIn).not.toBeChecked();

    // Page title (h1) — English default
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/private messages|mensajes|mensagens|messages/i);

    // Toggle on — UI should accept (no crash; may show extension banner)
    await optIn.check();
    await expect(optIn).toBeChecked();

    // Compose area appears when opted in
    await expect(compose.getByLabel(/recipient/i)).toBeVisible();
    await expect(compose.getByLabel(/^message$/i)).toBeVisible();
    await expect(compose.getByRole('button', { name: 'Send' })).toBeDisabled();

    // Toggle off again
    await optIn.uncheck();
    await expect(optIn).not.toBeChecked();
    await expect(compose).toHaveCount(0);
  });

  test('opt-in control is keyboard reachable', async ({ page }) => {
    const optIn = page.getByTestId('messages-opt-in');
    await expect(optIn).toBeVisible({ timeout: 20_000 });
    await optIn.focus();
    await expect(optIn).toBeFocused();
    await page.keyboard.press('Space');
    await expect(optIn).toBeChecked();
    await page.reload();
    await expect(optIn).toBeChecked();
    await expect(page.getByText(/Install a Nostr extension to use chat/i)).toBeVisible();
  });
});
