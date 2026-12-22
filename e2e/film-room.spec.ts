import { expect, test } from '@playwright/test';

test('cinema is on demand, changes projects and plays all eight short films', async ({ page }) => {
  test.setTimeout(90000);
  const movies = new Set<string>();
  page.on('request', (req) => { if (req.url().endsWith('.mp4')) movies.add(req.url()); });
  await page.goto('/demo');
  const choices = page.locator('.kr-picker button');
  await expect(choices).toHaveCount(8);
  expect(movies.size).toBe(0);
  for (const choice of await choices.all()) {
    await choice.click();
    const stage = page.locator('.kr-stage');
    await page.locator('.kr-strip button').last().click();
    await expect(stage.locator('img')).toHaveAttribute('src', /2\.webp$/);
    await stage.getByRole('button').click();
    await expect
      .poll(() => stage.locator('video').evaluate((el) => (el as HTMLVideoElement).currentTime), {
        timeout: 12000,
      })
      .toBeGreaterThan(0.1);
  }
  expect(movies.size).toBe(8);
});

test('mobile gallery shows FilmCard grid, opens project detail, keeps simulation local', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/demo');
  await page.waitForTimeout(1000);
  await expect(page.locator('a.kr-card').first()).toBeVisible({ timeout: 12000 });
  await page.locator('a.kr-card').filter({ hasText: 'Earth to Table' }).click();
  await expect(page.getByRole('heading', { name: 'Earth to Table' })).toBeVisible({
    timeout: 12000,
  });
  await expect(page.getByText('Shared kiln')).toBeVisible();
  await expect(page.getByText(/Demo price/)).toHaveCount(3);
  await page.getByRole('link', { name: /Next project/ }).click();
  await expect(page.getByRole('heading', { name: 'Above the Tree Line' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});