import { expect, test } from '@playwright/test';

/**
 * Characterization tests pinning current route contracts, strict-mode DOM hooks,
 * metadata invariants, and viewport overflow limits before the UI revamp.
 */
const CORE_ROUTES = [
  { path: '/', expectedStatus: 200, jsonLdType: 'PodcastSeries' },
  { path: '/episodios/', expectedStatus: 200, jsonLdType: 'PodcastSeries' },
  {
    path: '/episodios/ep-001-bem-vindo-ao-cloud-casters/',
    expectedStatus: 200,
    jsonLdType: 'PodcastEpisode',
  },
  {
    path: '/episodios/ep-002-arquitetura-cloud-native/',
    expectedStatus: 200,
    jsonLdType: 'PodcastEpisode',
  },
  { path: '/sobre/', expectedStatus: 200, jsonLdType: 'PodcastSeries' },
  { path: '/privacidade/', expectedStatus: 200, jsonLdType: 'PodcastSeries' },
] as const;

test.describe('Characterization: Route Contracts & Strict-Mode Invariants', () => {
  for (const route of CORE_ROUTES) {
    test(`${route.path} preserves pt-BR shell, canonical SEO/JSON-LD, unique chrome hooks, and zero horizontal overflow`, async ({
      page,
    }) => {
      const response = await page.goto(route.path);
      expect(response?.status()).toBe(route.expectedStatus);

      await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

      // Canonical URL and RSS alternate link
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
      await expect(page.locator('link[rel="alternate"][type="application/rss+xml"]')).toHaveCount(
        1,
      );

      // JSON-LD structured data matches expected Schema.org type
      const jsonLdRaw = await page.locator('script[type="application/ld+json"]').textContent();
      expect(jsonLdRaw).toBeTruthy();
      const parsedJsonLd = JSON.parse(jsonLdRaw ?? '{}') as { '@type'?: string };
      expect(parsedJsonLd['@type']).toBe(route.jsonLdType);

      // Unique persistent chrome triggers (strict-mode contracts)
      await expect(page.locator('[data-theme-toggle]')).toHaveCount(1);
      await expect(page.locator('[data-open-consent]')).toHaveCount(1);

      // Zero horizontal overflow on both desktop and mobile viewports
      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(hasHorizontalOverflow).toBe(false);
    });
  }

  test('Home (/) pins single hero play trigger, single subscribe platform links, and /episodios/ link in main', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page.locator('[data-hero-play]')).toHaveCount(1);
    await expect(page.locator('[data-track-subscribe="spotify"]')).toHaveCount(1);
    await expect(page.locator('[data-track-subscribe="youtube"]')).toHaveCount(1);
    await expect(page.locator('[data-track-subscribe="rss"]')).toHaveCount(1);
    await expect(page.locator('main a[href="/episodios/"]').first()).toBeVisible();
  });

  test('About (/sobre/) pins single spotify subscribe link and host monogram contract', async ({
    page,
  }) => {
    await page.goto('/sobre/');

    await expect(page.locator('[data-track-subscribe="spotify"]')).toHaveCount(1);
    await expect(page.locator('[data-host-card]').first()).toContainText('Fabricio Sanchez');
    await expect(page.locator('[data-host-monogram]').first()).toHaveText('FS');
  });

  test('Mobile navigation drawer opens and closes via Escape', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Mobile drawer toggle is only visible on mobile viewports');

    await page.goto('/');
    const toggle = page.locator('[data-mobile-menu-toggle]');
    const drawer = page.locator('[data-mobile-drawer]');

    await expect(toggle).toBeVisible();
    await expect(drawer).toBeHidden();

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(drawer).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(drawer).toBeHidden();
  });

  test('Header & Footer brand links and static brand assets resolve cleanly', async ({
    page,
    request,
  }) => {
    await page.goto('/');

    const headerBrand = page.locator('header .cc-brand');
    await expect(headerBrand).toHaveCount(1);
    await expect(headerBrand).toHaveAttribute('href', '/');
    await expect(headerBrand).toHaveAccessibleName('Cloud Casters');
    await expect(headerBrand.locator('svg')).toHaveCount(1);
    await expect(headerBrand.locator('svg')).toBeVisible();

    const footerBrand = page.locator('footer .cc-footer-logo');
    await expect(footerBrand).toHaveCount(1);
    await expect(footerBrand).toHaveAttribute('href', '/');
    await expect(footerBrand).toHaveAccessibleName('Cloud Casters');
    await expect(footerBrand.locator('svg')).toHaveCount(1);
    await expect(footerBrand.locator('svg')).toBeVisible();

    for (const assetPath of [
      '/favicon.svg',
      '/images/podcast-cover.png',
      '/images/podcast-cover.svg',
    ]) {
      const response = await request.get(assetPath);
      expect(response.status(), `${assetPath} should return HTTP 200`).toBe(200);
    }
  });
});
