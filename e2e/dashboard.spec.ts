import { test, expect } from '@playwright/test';

test('signed-out dashboard keeps the return destination without starting a demo', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/auth\?next=%2Fdashboard$/);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /demo_creator/i })).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign Up', pressed: false }).click();
  await expect(page.getByRole('heading', { name: /Create your creator account/i })).toBeVisible();
  await expect(page).toHaveURL(/\/auth\?next=%2Fdashboard&mode=signup$/);
});

// Use the explicit local demo entry rather than forging a session.
test.describe('sample creator dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('katoa_changelog_seen', JSON.stringify('1.1.0'));
    });
    await page.goto('/demo');
    await page.getByRole('button', { name: 'Open demo dashboard' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('demo dashboard shows welcome, honest stats, and project cards', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });

    await expect(page.getByRole('heading', { name: /demo_creator/i })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText(/explore with sample data/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /view sample profile/i }).first()).toHaveAttribute(
      'href',
      '/demo?creator=luna_vip',
    );
    await expect(page.locator('a[href="/project"], a[href="/u/demo_creator"]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Copy HTML' })).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: /dashboard shortcuts/i }).getByRole('link', { name: 'NIP-05' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: /dashboard shortcuts/i }).getByRole('link', { name: 'Wallet' })).toHaveAttribute(
      'href',
      '/settings',
    );
    await expect(page.getByRole('heading', { name: /Your projects/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Skate Colombia' })).toBeVisible();
    await expect(page.getByRole('button', { name: /New project/i }).first()).toBeVisible();

    // Fake "Supporters · Coming soon" is gone; following is a real count.
    await expect(page.getByText('Coming soon')).toHaveCount(0);
    await expect(page.getByText('Views')).toHaveCount(0);

    await page.getByRole('tab', { name: /Wishlists/i }).first().click();
    await expect(page.getByRole('heading', { name: /Medellín Youth/i }).first()).toBeVisible();

    await page.getByRole('tab', { name: /Total Raised/i }).click();
    await expect(page.getByText(/Sample — live totals update after confirmed Lightning/i)).toBeVisible();

    // Per-channel split: sample totals settle Lightning/on-chain/zaps, and the
    // silent-payment row is listed but never counted as settled.
    await expect(page.getByRole('heading', { name: /earnings by channel/i })).toBeVisible();
    await expect(page.getByText(/excluded from settled totals/i)).toBeVisible();
    await expect(page.getByText('3,250,000').first()).toBeVisible();
    await expect(page.getByText('150,000').first()).toBeVisible();
    await expect(page.getByText(/no invoice, hash or receipt/i)).toBeVisible();
    await expect(page.getByText(/only rows a trusted server confirmed/i)).toBeVisible();

    await page.screenshot({ path: 'test-results/dashboard-desktop.png', fullPage: true });
  });

  test('dashboard is usable on a phone viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dashboard');

    await expect(page.getByRole('heading', { name: /demo_creator/i })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole('heading', { name: 'Skate Colombia' })).toBeVisible();

    await page.screenshot({ path: 'test-results/dashboard-mobile.png', fullPage: true });
  });
});
