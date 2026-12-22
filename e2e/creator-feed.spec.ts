import { test, expect } from '@playwright/test';

test.describe('Luna demo feed', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('katoa_changelog_seen', JSON.stringify('1.1.0'));
    });
    await page.goto('/demo?wishlist=luna-exclusive-videos');
    await expect(page.getByRole('heading', { name: 'Latest posts' })).toBeVisible();
  });

  test('subscription reveals locked posts until cancelled', async ({ page }) => {
    const members = page.getByText(/Members-only cut/);
    await expect(page.getByText('Subscribe to unlock')).toBeVisible();
    await expect(members).toBeHidden();
    await page.getByRole('button', { name: 'Subscribe', exact: true }).click();
    await expect(page.getByText(/You're subscribed/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Subscribed', exact: true })).toBeVisible();
    await expect(members).toBeVisible();
    await page.getByRole('button', { name: 'Cancel demo subscription' }).click();
    await expect(members).toBeHidden();
  });

  test('single preview opens free without unlocking members-only posts', async ({ page }) => {
    const still = page.getByText(/Early-access still/);
    await expect(still).toBeHidden();
    await page.getByRole('button', { name: 'Unlock free' }).click();
    await expect(page.getByText('Demo unlock — not a Lightning payment')).toBeVisible();
    await expect(still).toBeVisible();
    await expect(page.getByText('Subscribe to unlock')).toBeVisible();
    await expect(page.getByText(/Members-only cut/)).toBeHidden();
  });

  test('like increments the count and can be undone', async ({ page }) => {
    const post = page.getByRole('article').filter({ hasText: 'Golden hour' }).last();
    const like = post.getByRole('button', { name: 'Like', exact: true });
    await expect(like).toHaveText('12,400');
    await like.click();
    const unlike = post.getByRole('button', { name: 'Unlike', exact: true });
    await expect(unlike).toHaveAttribute('aria-pressed', 'true');
    await expect(unlike).toHaveText('12,401');
    await unlike.click();
    await expect(like).toHaveText('12,400');
  });
});
