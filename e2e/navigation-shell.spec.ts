import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page, baseURL }) => {
  test.setTimeout(90_000);
  await page.route('**/*', route => route.request().url().startsWith(`${baseURL}/`) && !route.request().url().includes('/btcmap-api-proxy') ? route.continue() : route.abort());
  await page.addInitScript(() => localStorage.setItem('katoa_changelog_seen', JSON.stringify('1.1.0')));
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto('/?lang=en&from=test#start');
});

test('language overrides the URL preference without losing page state', async ({ page }) => {
  const picker = page.locator('.nav-island select:has(option[value="en"])');
  await expect(picker.locator('option')).toHaveCount(7);
  for (const lang of ['es', 'pt', 'fr', 'de', 'ja', 'zh', 'en']) {
    await picker.selectOption(lang);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page).toHaveURL(`/?lang=${lang}&from=test#start`);
    for (const width of [320, 768, 1024, 1280]) {
      await page.evaluate(theme => document.documentElement.dataset.theme = theme, width === 320 || width === 1024 ? 'light' : 'dark');
      await page.setViewportSize({ width, height: 600 });
      const overflow = await page.locator('.nav-island, footer.site-footer, nav[aria-label]:visible').evaluateAll(nodes =>
        nodes.filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.className));
      expect(overflow, `${lang} at ${width}px`).toEqual([]);
    }
  }
});

test('both menus contain focus and restore the opener', async ({ page }) => {
  for (const name of ['KATOA Menu', 'More']) {
    const trigger = page.getByRole('button', { name, exact: true });
    await trigger.click();
    const panel = page.getByRole('dialog', { name });
    await expect(panel.getByRole('button', { name: 'Close menu' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(panel.locator(':focus')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(panel).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  }
  await expect(page.locator('footer').getByText('Safe harbour', { exact: true })).toBeVisible();
});