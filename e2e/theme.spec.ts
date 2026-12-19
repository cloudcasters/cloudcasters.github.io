import { expect, test } from '@playwright/test';

test.describe('Light-first Theme & Dark Toggle (No-FOUC + View Transitions + Cross-tab)', () => {
  test('defaults to Light mode, persists Dark mode without flash on reload, and preserves across navigation', async ({
    page,
  }) => {
    await page.goto('/');

    // Light-first default
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const toggle = page.locator('[data-theme-toggle]');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');

    // Toggle to Dark mode
    await toggle.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');

    const storedTheme = await page.evaluate(() => window.localStorage.getItem('cc-theme'));
    expect(storedTheme).toBe('dark');

    // Reload and verify data-theme="dark" is applied before/at domcontentloaded (no FOUC)
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('[data-theme-toggle]')).toHaveAttribute('aria-pressed', 'true');

    // Navigate via Astro View Transitions and confirm Dark mode stays intact
    await page.locator('main a[href="/episodios/"]').first().click();
    await expect(page).toHaveURL(/\/episodios\//);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Cross-tab storage sync switches back to Light mode
    await page.evaluate(() => {
      window.localStorage.setItem('cc-theme', 'light');
      window.dispatchEvent(new StorageEvent('storage', { key: 'cc-theme', newValue: 'light' }));
    });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});
