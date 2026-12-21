import { test, expect } from '@playwright/test';

/**
 * The creator profile is a 5-section tab strip (Story / Media / Goals / Updates /
 * Proof) with Story open by default; public wishlists live under Goals. Assert the
 * link through the tab the way a supporter reaches it, rather than assuming DOM
 * order — that assumption is what made this spec drift.
 */
test.describe('creator profile', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('katoa_changelog_seen', JSON.stringify('1.1.0'));
    });
  });

  test('Luna demo profile has local actions and a reachable wishlist', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/demo');
    await page.getByRole('link', { name: 'Open profile' }).click();
    await expect(page).toHaveURL(/\/demo\?creator=luna_vip$/);

    await expect(page.getByRole('heading', { name: '@luna_vip', exact: true })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole('button', { name: /Support @luna_vip/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Subscribe/i }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Follow', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Following' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Message', exact: true }).click();
    await page.getByLabel('Practice message').fill('Love the new cut!');
    await page.getByRole('button', { name: 'Preview message' }).click();
    await expect(page.getByText('Not sent: Love the new cut!')).toBeVisible();

    await expect(page.getByRole('tab')).toHaveText([/Story/i, /Media/i, /Goals/i, /Updates/i, /Proof/i]);

    const wishlistLink = page.getByRole('link', { name: /Exclusive Video Collection/ });
    await page.getByRole('tab', { name: /^Goals$/i }).click();
    await expect(wishlistLink).toBeVisible();
    await expect(wishlistLink).toHaveAttribute('href', '/demo?wishlist=luna-exclusive-videos');

    // The link is not decorative: it opens the wishlist.
    await wishlistLink.click();
    await expect(page).toHaveURL(/\/demo\?wishlist=luna-exclusive-videos$/);
    await expect(page.getByRole('heading', { name: /Exclusive Video Collection/ })).toBeVisible();
    await page.getByRole('button', { name: '21k', exact: true }).click();
    await expect(page.getByText(/No money sent/)).toBeVisible();
  });
});
