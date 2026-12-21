import { test, expect } from '@playwright/test';

test.describe('wishlist template', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('katoa_changelog_seen', JSON.stringify('1.1.0'));
    });
  });

  for (const [slug, title] of [
    ['paul-first-ep', 'Paul — First Independent EP'],
    ['maria-codes-live', 'Maria Codes — Live Build Series'],
    ['medellin-skate-park', 'Skateboard Park for Medellín Youth'],
  ]) {
    test(`landing sample opens ${slug} inside the demo`, async ({ page }) => {
      await page.goto('/');
      await page.locator(`a[href="/demo?wishlist=${slug}"]`).click();
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      await expect(page.getByText(/Luna films/)).toHaveCount(0);
      await expect(page.locator('a[href*="?creator="]')).toHaveCount(0);
      await expect(page.getByText(/Free simulation/)).toBeVisible();
    });
  }

  test('subscription tiers sit full-width, not squished in the sidebar', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/demo?wishlist=medellin-skate-park');

    await expect(page.getByRole('heading', { name: /Medellín Youth/i })).toBeVisible({
      timeout: 30_000,
    });

    const subscribeHeading = page.getByRole('heading', { name: /Support skate_colombia/i });
    await expect(subscribeHeading).toBeVisible();

    const buttons = page.getByRole('button', { name: /^Try .* free$/ });
    await expect(buttons).toHaveCount(3);

    const boxes = await Promise.all([0, 1, 2].map((i) => buttons.nth(i).boundingBox()));
    for (const box of boxes) {
      expect(box).toBeTruthy();
      expect(box!.width).toBeGreaterThan(220);
    }
    // Three cards in a row: similar y, spread across the page.
    const ys = boxes.map((b) => b!.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(40);
    expect(boxes[2]!.x).toBeGreaterThan(boxes[0]!.x + 240);

    await page.screenshot({
      path: testInfo.outputPath('medellin-desktop.png'),
      fullPage: true,
    });
  });

  test('subscription tiers stack cleanly on a phone viewport', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/demo?wishlist=medellin-skate-park');

    const buttons = page.getByRole('button', { name: /^Try .* free$/ });
    await expect(buttons.first()).toBeVisible({ timeout: 30_000 });
    await expect(buttons).toHaveCount(3);

    const boxes = await Promise.all([0, 1, 2].map((i) => buttons.nth(i).boundingBox()));
    for (const box of boxes) {
      expect(box).toBeTruthy();
      expect(box!.width).toBeGreaterThan(260);
    }
    // Stacked: later cards sit below earlier ones.
    expect(boxes[1]!.y).toBeGreaterThan(boxes[0]!.y + 80);
    expect(boxes[2]!.y).toBeGreaterThan(boxes[1]!.y + 80);

    await page.screenshot({
      path: testInfo.outputPath('medellin-mobile.png'),
      fullPage: true,
    });
    await buttons.nth(1).click();
    await expect(page.getByText(/You're subscribed.*Patron/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});
