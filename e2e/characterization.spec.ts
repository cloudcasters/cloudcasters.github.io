import { expect, test } from '@playwright/test';
import { loadPtBrCatalog } from './helpers/catalog';

const catalog = loadPtBrCatalog();

const CORE_ROUTES = [
  { path: '/', expectedStatus: 200, jsonLdType: 'PodcastSeries' },
  { path: '/episodios/', expectedStatus: 200, jsonLdType: 'PodcastSeries' },
  {
    path: catalog.latest.path,
    expectedStatus: 200,
    jsonLdType: 'PodcastEpisode',
  },
  {
    path: catalog.xpEpisode.path,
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
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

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
    await expect(page.locator('[data-track-subscribe="apple"]')).toHaveCount(1);
    await expect(page.locator('[data-track-subscribe="rss"]')).toHaveCount(1);
    await expect(page.locator('main a[href="/episodios/"]').first()).toBeVisible();
  });

  test('About (/sobre/) pins single spotify subscribe link, host avatar, and social links', async ({
    page,
  }) => {
    await page.goto('/sobre/');

    await expect(page.locator('[data-track-subscribe="spotify"]')).toHaveCount(1);
    const hostCard = page.locator('[data-host-card]').first();
    await expect(hostCard).toContainText('Fabricio Sanchez');

    const avatar = hostCard.locator('[data-host-avatar]');
    await expect(avatar).toBeVisible();
    await expect(avatar).toHaveAttribute('src', '/images/host-fabricio-sanchez.jpg');

    await expect(hostCard.getByRole('link', { name: /GitHub/i })).toHaveAttribute(
      'href',
      'https://github.com/fabriciosanchez',
    );
    await expect(hostCard.getByRole('link', { name: /YouTube/i })).toHaveAttribute(
      'href',
      'https://www.youtube.com/channel/UC6il5eEbwInXJ8X3Ip7QMQw',
    );
    await expect(hostCard.getByRole('link', { name: /Website/i })).toHaveAttribute(
      'href',
      'https://fabriciosanchez.com',
    );
    await expect(hostCard.getByRole('link', { name: /LinkedIn/i })).toHaveAttribute(
      'href',
      'https://linkedin.com/in/fabriciosanchez',
    );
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
    await expect(headerBrand.locator('.cc-brand-mark')).toHaveCount(0);
    const headerSvg = headerBrand.locator('svg');
    await expect(headerSvg).toHaveCount(1);
    await expect(headerSvg).toBeVisible();
    await expect(headerSvg).toHaveAttribute('aria-hidden', 'true');
    await expect(headerSvg).toHaveAttribute('width', '44');
    await expect(headerSvg).toHaveAttribute('height', '32');

    const footerBrand = page.locator('footer .cc-footer-logo');
    await expect(footerBrand).toHaveCount(1);
    await expect(footerBrand).toHaveAttribute('href', '/');
    await expect(footerBrand).toHaveAccessibleName('Cloud Casters');
    await expect(footerBrand.locator('.cc-footer-mark')).toHaveCount(0);
    const footerSvg = footerBrand.locator('svg');
    await expect(footerSvg).toHaveCount(1);
    await expect(footerSvg).toBeVisible();
    await expect(footerSvg).toHaveAttribute('aria-hidden', 'true');
    await expect(footerSvg).toHaveAttribute('width', '39');
    await expect(footerSvg).toHaveAttribute('height', '28');

    const duplicateIds = await page.evaluate(() => {
      const ids = Array.from(document.querySelectorAll('[id]')).map((el) => el.id);
      return ids.filter((id, index) => ids.indexOf(id) !== index);
    });
    expect(duplicateIds).toEqual([]);

    const iconLinks = await page.evaluate(() =>
      Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')).map((el) => ({
        type: el.getAttribute('type'),
        sizes: el.getAttribute('sizes'),
        href: el.getAttribute('href'),
      })),
    );
    expect(iconLinks).toEqual([
      { type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' },
      { type: 'image/svg+xml', sizes: null, href: '/favicon.svg' },
    ]);

    const appleTouchIcon = page.locator('head link[rel="apple-touch-icon"]');
    await expect(appleTouchIcon).toHaveCount(1);
    await expect(appleTouchIcon).toHaveAttribute('sizes', '180x180');
    await expect(appleTouchIcon).toHaveAttribute('href', '/apple-touch-icon.png');

    for (const assetPath of [
      '/favicon.svg',
      '/favicon-32x32.png',
      '/apple-touch-icon.png',
      '/images/podcast-cover.png',
      '/images/podcast-cover.svg',
      '/images/podcast-cover-rss.png',
    ]) {
      const response = await request.get(assetPath);
      expect(response.status(), `${assetPath} should return HTTP 200`).toBe(200);
    }
  });

  test('RSS & chapters endpoints resolve with HTTP 200 and align with head discovery links', async ({
    page,
    request,
  }) => {
    await page.goto('/');

    const rssLink = page.locator('link[rel="alternate"][type="application/rss+xml"]');
    await expect(rssLink).toHaveCount(1);
    const rssHref = await rssLink.getAttribute('href');
    expect(rssHref).toBe('https://cloudcasters.org/rss.xml');

    const jsonLdRaw = await page.locator('script[type="application/ld+json"]').textContent();
    const parsedJsonLd = JSON.parse(jsonLdRaw ?? '{}') as { webFeed?: string };
    expect(parsedJsonLd.webFeed).toBe('https://cloudcasters.org/rss.xml');

    expect((await request.get('/rss.xml')).status()).toBe(200);
    expect((await request.get('/rss/cloudcasters.xml')).status()).toBe(200);
    expect((await request.get('/rss/xp.xml')).status()).toBe(200);
    expect((await request.get(`/chapters/${catalog.withChapters.slug}.json`)).status()).toBe(200);
  });
});
