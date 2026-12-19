import { expect, test } from '@playwright/test';

test.describe('LGPD Cookie Consent (Consent Mode v2 & Preferences)', () => {
  test('defaults analytics_storage to denied, persists opt-in, and supports revoking via footer and /privacidade/', async ({
    page,
  }) => {
    await page.goto('/');

    // Default-denied Consent Mode v2 must be queued before any user interaction
    const initialConsentCommands = await page.evaluate(() => {
      const dl = (window.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>));
      return dl.filter((args) => args[0] === 'consent');
    });
    expect(initialConsentCommands[0]).toEqual([
      'consent',
      'default',
      {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      },
    ]);

    // Fresh session displays the LGPD banner
    const banner = page.locator('[data-consent-banner]');
    await expect(banner).toBeVisible();

    // Accept analytics cookies
    await banner.locator('[data-banner-accept]').click();
    await expect(banner).toHaveCount(0);

    // Persisted in cc-consent and updated in dataLayer
    const storedAfterAccept = await page.evaluate(() =>
      JSON.parse(window.localStorage.getItem('cc-consent') ?? 'null'),
    );
    expect(storedAfterAccept?.version).toBe(1);
    expect(storedAfterAccept?.analytics).toBe('granted');

    // Reload stays hidden and keeps granted state
    await page.reload();
    await expect(page.locator('[data-consent-banner]')).toHaveCount(0);

    // Re-open via Footer "Gerenciar cookies" and reject
    await page.locator('[data-open-consent]').click();
    await expect(banner).toBeVisible();
    await banner.locator('[data-banner-reject]').click();
    await expect(banner).toHaveCount(0);

    const storedAfterReject = await page.evaluate(() =>
      JSON.parse(window.localStorage.getItem('cc-consent') ?? 'null'),
    );
    expect(storedAfterReject?.analytics).toBe('denied');

    // Visit /privacidade/ and verify inline status + toggle back to granted
    await page.goto('/privacidade/');
    const statusLabel = page.locator('[data-consent-status-label]');
    await expect(statusLabel).toHaveText('Desativados');

    await page.locator('[data-privacy-consent-panel] [data-consent-accept]').click();
    await expect(statusLabel).toHaveText('Ativados');
  });
});
