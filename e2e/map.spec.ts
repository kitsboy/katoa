import { test, expect } from '@playwright/test';

/**
 * Smoke: /explore map surface mounts and the map chrome is interactive
 * (layer toggles + share button present, no render crash).
 */
test.describe('explore map', () => {
  test('map frame mounts with layer toggles and share', async ({ page }) => {
    // ChangelogModal auto-opens at ~1.5s in fresh contexts and would cover the
    // map chrome — pre-seed the seen flag so the run is deterministic.
    // (getStorage JSON-parses, so the seed must be a quoted string.)
    await page.addInitScript(() => {
      localStorage.setItem('katoa_changelog_seen', JSON.stringify('1.1.0'));
    });
    await page.goto('/explore?map=1');

    const canvas = page.locator('.unified-btcmap__canvas');
    await expect(canvas).toBeVisible({ timeout: 30_000 });

    // The canvas checks MapLibre initialization, not successful tile delivery.
    await expect(page.locator('.unified-btcmap__canvas .maplibregl-canvas')).toBeVisible({ timeout: 30_000 });

    // Layer toggles
    const merchants = page.getByRole('button', { name: /merchants/i, pressed: true });
    await expect(merchants).toBeVisible();
    await merchants.click();
    await page.getByRole('button', { name: /merchants/i, pressed: false }).click();
    await expect(merchants).toBeVisible();
    await expect(page.getByRole('button', { name: /KATOA/i }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /events|eventos|événements|veranstaltungen|活动|イベント/i }).first()).toBeVisible();

    // Share button present and clickable
    const share = page.getByRole('button', { name: /share map view|compartir vista|compartilhar vista|kartenansicht teilen|分享地图视图|地図ビューを共有/i });
    await expect(share).toBeVisible();
    await share.click();

    // No fatal page error: heading still present
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/explore|explorar|explorar|explorer|entdecken|探索|探す/i);
  });

  test('map search box is reachable', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('katoa_changelog_seen', JSON.stringify('1.1.0'));
    });
    await page.goto('/explore?map=1');

    const search = page.getByRole('combobox', { name: /search merchants and areas/i });
    await expect(search).toBeVisible({ timeout: 30_000 });
    await search.focus();
    await expect(search).toBeFocused();
    await page.getByRole('button', { name: 'Map', exact: true, pressed: true }).click();
    await expect(search).toHaveCount(0);
    await expect(page).toHaveURL(/\/explore\/?$/);
  });

  test('reopening the map offline uses the cached OpenFreeMap style', async ({ page, context }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => {
      localStorage.setItem('katoa_changelog_seen', JSON.stringify('1.1.0'));
    });
    // First view: the service worker registers and (after it takes control) caches
    // the style JSON, vector .pbf tiles, glyphs and sprites from tiles.openfreemap.org.
    await page.goto('/explore?map=1');
    await expect(page.locator('.unified-btcmap__canvas .maplibregl-canvas')).toBeVisible({ timeout: 30_000 });

    // main.tsx auto-registers only in production. Exercise the same worker on Vite dev.
    const viteDev = await page.locator('script[src="/@vite/client"]').count() > 0;
    if (viteDev) await page.evaluate(async () => { await navigator.serviceWorker.register('/sw.js'); });
    // Wait for the SW to control the page, then reload so the tile requests on this
    // load are intercepted and stored in the persistent tile cache.
    await page.waitForFunction(
      () => !!navigator.serviceWorker.controller,
      undefined,
      { timeout: 30_000 }
    );
    await page.reload();
    await expect(page.locator('.unified-btcmap__canvas .maplibregl-canvas')).toBeVisible({ timeout: 30_000 });

    // The SW tile cache should now hold basemap responses.
    await page.waitForFunction(
      async () => {
        const cache = await caches.open('katoa-map-tiles-v1');
        return (await cache.keys()).some(request => request.url.includes('/styles/'));
      },
      undefined,
      { timeout: 30_000 }
    );

    // The worker caches production bundles, not Vite's TSX and HMR endpoints.
    // Remount the map offline on dev; require a full offline reload on preview.
    const toggle = page.getByRole('button', { name: 'Map', exact: true });
    const canvas = page.locator('.unified-btcmap__canvas .maplibregl-canvas');
    if (viteDev) {
      await toggle.click();
      await expect(canvas).toHaveCount(0);
    }
    await context.setOffline(true);
    const [response] = await Promise.all([
      page.waitForResponse(r => r.fromServiceWorker() && r.url().startsWith('https://tiles.openfreemap.org/styles/')),
      viteDev ? toggle.click() : page.reload(),
    ]);
    await expect(canvas).toBeVisible({ timeout: 30_000 });
    expect(response.fromServiceWorker()).toBe(true);
    expect((await response.json()).layers.length).toBeGreaterThan(0);
    await context.setOffline(false);
  });
});
