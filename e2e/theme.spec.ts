import { expect, test } from '@playwright/test';

test.describe('Dark-first Theme & Light Toggle (No-FOUC + View Transitions + Cross-tab)', () => {
  test('defaults to Dark mode, persists Light mode without flash on reload, and preserves across navigation', async ({
    page,
  }) => {
    await page.goto('/');

    // Dark-first default
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const toggle = page.locator('[data-theme-toggle]');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');

    const darkTokens = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return {
        canvas: style.getPropertyValue('--cc-bg-canvas').trim().toLowerCase(),
        accentPrimary: style.getPropertyValue('--cc-accent-primary').trim().toLowerCase(),
        accentText: style.getPropertyValue('--cc-accent-text').trim().toLowerCase(),
      };
    });
    expect(darkTokens).toEqual({
      canvas: '#050505',
      accentPrimary: '#0c7598',
      accentText: '#91d9f8',
    });

    // Toggle to Light mode
    await toggle.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');

    const lightTokens = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return {
        canvas: style.getPropertyValue('--cc-bg-canvas').trim().toLowerCase(),
        accentPrimary: style.getPropertyValue('--cc-accent-primary').trim().toLowerCase(),
        accentText: style.getPropertyValue('--cc-accent-text').trim().toLowerCase(),
      };
    });
    expect(lightTokens).toEqual({
      canvas: '#f7fafc',
      accentPrimary: '#0c7598',
      accentText: '#095f7d',
    });

    const storedTheme = await page.evaluate(() => window.localStorage.getItem('cc-theme'));
    expect(storedTheme).toBe('light');

    // Reload and verify data-theme="light" is applied before/at domcontentloaded (no FOUC)
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('[data-theme-toggle]')).toHaveAttribute('aria-pressed', 'false');

    // Navigate via Astro View Transitions and confirm Light mode stays intact
    await page.locator('main a[href="/episodios/"]').first().click();
    await expect(page).toHaveURL(/\/episodios\//);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // Cross-tab storage sync switches back to Dark mode
    await page.evaluate(() => {
      window.localStorage.setItem('cc-theme', 'dark');
      window.dispatchEvent(new StorageEvent('storage', { key: 'cc-theme', newValue: 'dark' }));
    });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});
