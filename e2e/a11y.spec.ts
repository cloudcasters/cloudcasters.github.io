import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { loadPtBrCatalog, stubR2Audio } from './helpers/catalog';

const catalog = loadPtBrCatalog();

const ROUTES = [
  { name: 'Home', path: '/' },
  { name: 'Episodes Archive', path: '/episodios/' },
  { name: 'Episode Detail (Latest)', path: catalog.latest.path },
  { name: 'Episode Detail (XP)', path: catalog.xpEpisode.path },
  { name: 'About', path: '/sobre/' },
  { name: 'Privacy', path: '/privacidade/' },
  { name: '404', path: '/404' },
];

test.describe('WCAG 2.1 AA Accessibility (Light & Dark themes)', () => {
  for (const theme of ['light', 'dark'] as const) {
    for (const route of ROUTES) {
      test(`${route.name} (${route.path}) has zero critical/serious axe violations in ${theme} mode`, async ({
        page,
      }) => {
        await page.addInitScript((t) => {
          window.localStorage.setItem('cc-theme', t);
        }, theme);

        await page.goto(route.path);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();

        const blockingViolations = results.violations.filter(
          (v) => v.impact === 'critical' || v.impact === 'serious',
        );

        expect(
          blockingViolations,
          blockingViolations
            .map((v) => `[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} nodes)`)
            .join('\n'),
        ).toEqual([]);
      });
    }
  }

  test('supports keyboard-only operation of ConsentBanner and PersistentPlayer (plus MediaToggle when present)', async ({
    page,
  }) => {
    await stubR2Audio(page);
    await page.route('https://www.youtube-nocookie.com/embed/*', async (route) => {
      await route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' });
    });
    await page.route('https://www.youtube.com/iframe_api', async (route) => {
      await route.abort();
    });

    const targetEp = catalog.videoEpisode ?? catalog.latest;
    await page.goto(targetEp.path);

    // 1. Accept LGPD ConsentBanner via keyboard
    const acceptBtn = page.locator('[data-banner-accept]');
    await expect(acceptBtn).toBeVisible();
    await acceptBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-consent-banner]')).toHaveCount(0);

    // 2. Start episode playback via keyboard
    const playSelector = catalog.videoEpisode
      ? '[data-media-audio-play]'
      : '[data-detail-audio-play]';
    const playBtn = page.locator(playSelector);
    await playBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-player-dock]')).toBeVisible();

    // 3. Operate PersistentPlayer speed & pause controls via keyboard
    const dockSpeed = page.locator('[data-player-speed]');
    await dockSpeed.focus();
    await page.keyboard.press('Space');
    await expect(dockSpeed).toHaveText('1.25x');

    const dockPlayToggle = page.locator('[data-player-play-toggle]');
    await dockPlayToggle.focus();
    await page.keyboard.press('Enter');
    const isPlayingAfterPause = await page.evaluate(
      () => window.__ccPlayerStore?.getSnapshot().isPlaying ?? true,
    );
    expect(isPlayingAfterPause).toBe(false);

    // 4. Switch MediaToggle tabs via keyboard when a video episode is present
    if (catalog.videoEpisode) {
      const audioTab = page.locator('[data-media-tab="audio"]');
      const videoTab = page.locator('[data-media-tab="video"]');
      await audioTab.focus();
      await page.keyboard.press('ArrowRight');
      await expect(videoTab).toHaveAttribute('aria-selected', 'true');

      await page.keyboard.press('ArrowLeft');
      await expect(audioTab).toHaveAttribute('aria-selected', 'true');
    }
  });
});
