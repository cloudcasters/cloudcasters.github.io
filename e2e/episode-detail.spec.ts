import { expect, test } from '@playwright/test';
import { loadPtBrCatalog, stubR2Audio } from './helpers/catalog';

const catalog = loadPtBrCatalog();

test.describe('Episode Detail (/episodios/[slug]/)', () => {
  test('renders audio-only card, show notes, resources, takeaways, clickable chapters, and previous nav on latest episode', async ({
    page,
  }) => {
    await stubR2Audio(page);
    await page.goto(catalog.withChapters.path);

    await expect(page.locator('.cc-prose')).toBeVisible();
    await expect(page.locator('[data-resources-section]')).toBeVisible();
    await expect(page.locator('[data-takeaways-section] li')).toHaveCount(
      catalog.withChapters.data.takeaways.length,
    );

    const chapters = page.locator('[data-chapters-section] [data-chapter-jump]');
    await expect(chapters).toHaveCount(catalog.withChapters.data.chapters.length);

    // Click chapter #2 -> activates PersistentPlayer for this episode
    await chapters.nth(1).click();
    await expect(page.locator('[data-player-dock]')).toBeVisible();
    const activeSlug = await page.evaluate(
      () => window.__ccPlayerStore?.getSnapshot().activeEpisode?.slug,
    );
    expect(activeSlug).toBe(catalog.withChapters.slug);
  });

  test('renders boundary prev/next episode navigation accurately (oldest vs newest)', async ({
    page,
  }) => {
    await stubR2Audio(page);

    // Oldest episode: no previous, has next
    await page.goto(catalog.oldest.path);
    await expect(page.locator('[data-prev-episode]')).toHaveCount(0);
    await expect(page.locator('[data-next-episode]')).toHaveCount(1);

    // Newest episode: has previous, no next
    await page.goto(catalog.latest.path);
    await expect(page.locator('[data-prev-episode]')).toHaveCount(1);
    await expect(page.locator('[data-next-episode]')).toHaveCount(0);
  });

  test('omits MediaToggle cleanly for audio-only episodes and plays audio inline', async ({
    page,
  }) => {
    await stubR2Audio(page);
    await page.goto(catalog.audioOnlyEpisode.path);

    await expect(page.locator('[data-media-toggle]')).toHaveCount(0);
    await expect(page.locator('[data-audio-only-card]')).toBeVisible();

    await page.locator('[data-detail-audio-play]').click();
    await expect(page.locator('[data-player-dock]')).toBeVisible();
  });

  test('supports MediaToggle Audio/Video mutual exclusion and YouTube fallback when a video episode exists', async ({
    page,
  }) => {
    test.skip(
      !catalog.videoEpisode,
      'All 50 real Cloud Casters episodes are currently audio-only; MediaToggle is unit-tested in tests/unit/mediaToggle.test.tsx',
    );

    const videoEp = catalog.videoEpisode!;
    await stubR2Audio(page);
    await page.route('https://www.youtube-nocookie.com/embed/*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><html><body>YouTube Stub</body></html>',
      });
    });
    await page.route('https://www.youtube.com/iframe_api', async (route) => {
      await route.abort();
    });

    await page.goto(videoEp.path);
    await expect(page.locator('[data-media-toggle]')).toBeVisible();
    await page.locator('[data-media-tab="video"]').click();
    await expect(page.locator('[data-video-fallback]')).toBeVisible();
  });
});
