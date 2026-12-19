import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const silentMp3Bytes = readFileSync(resolve(process.cwd(), 'e2e/fixtures/silent.mp3'));

test.describe('Episode Detail (/episodios/[slug]/)', () => {
  test('renders MediaToggle, MDX show notes, resources, and next nav for audio+video episode #1', async ({
    page,
  }) => {
    await page.route('https://cdn.cloudcasters.example/audio/*.mp3', async (route) => {
      await route.fulfill({ status: 200, contentType: 'audio/mpeg', body: silentMp3Bytes });
    });

    // Stub YouTube embed + IFrame API deterministically
    await page.route('https://www.youtube-nocookie.com/embed/*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><html><body>YouTube Stub</body></html>',
      });
    });
    await page.route('https://www.youtube.com/iframe_api', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `
          window.YT = {
            PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2 },
            Player: function(_el, opts) {
              window.__ytMockTriggerPlay = function() {
                if (opts && opts.events && opts.events.onStateChange) {
                  opts.events.onStateChange({ data: 1 });
                }
              };
              this.pauseVideo = function() { window.__ytPausedCount = (window.__ytPausedCount || 0) + 1; };
              this.destroy = function() {};
              this.getCurrentTime = function() { return 25; };
              this.getDuration = function() { return 100; };
            }
          };
          if (typeof window.onYouTubeIframeAPIReady === 'function') {
            window.onYouTubeIframeAPIReady();
          }
        `,
      });
    });

    await page.goto('/episodios/ep-001-bem-vindo-ao-cloud-casters/');

    await expect(page.locator('[data-media-toggle]')).toBeVisible();
    await expect(page.locator('.cc-prose')).toContainText('monólito modular');
    await expect(page.locator('[data-resources-section]')).toContainText('CNCF');
    await expect(page.locator('[data-prev-episode]')).toHaveCount(0);
    await expect(page.locator('[data-next-episode]')).toContainText('#2');

    // Start audio first
    await page.locator('[data-media-audio-play]').click();
    await expect(page.locator('[data-player-dock]')).toBeVisible();

    // Switch to Video tab and simulate YouTube PLAYING -> must pause PersistentPlayer
    await page.locator('[data-media-tab="video"]').click();
    await page.waitForFunction(
      () =>
        typeof (window as unknown as { __ytMockTriggerPlay?: () => void }).__ytMockTriggerPlay ===
        'function',
    );
    await page.evaluate(() => {
      (window as unknown as { __ytMockTriggerPlay?: () => void }).__ytMockTriggerPlay?.();
    });

    const isAudioStillPlaying = await page.evaluate(
      () => window.__ccPlayerStore?.getSnapshot().isPlaying ?? false,
    );
    expect(isAudioStillPlaying).toBe(false);
  });

  test('shows pt-BR YouTube fallback link when YouTube API script is blocked', async ({ page }) => {
    await page.route('https://www.youtube-nocookie.com/embed/*', async (route) => {
      await route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' });
    });
    await page.route('https://www.youtube.com/iframe_api', async (route) => {
      await route.abort();
    });

    await page.goto('/episodios/ep-001-bem-vindo-ao-cloud-casters/');
    await page.locator('[data-media-tab="video"]').click();

    const fallback = page.locator('[data-video-fallback]');
    await expect(fallback).toBeVisible();
    await expect(fallback.locator('a')).toHaveAttribute(
      'href',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    );
  });

  test('omits MediaToggle cleanly for audio-only episode #2 and renders previous episode nav', async ({
    page,
  }) => {
    await page.route('https://cdn.cloudcasters.example/audio/*.mp3', async (route) => {
      await route.fulfill({ status: 200, contentType: 'audio/mpeg', body: silentMp3Bytes });
    });

    await page.goto('/episodios/ep-002-arquitetura-cloud-native/');

    await expect(page.locator('[data-media-toggle]')).toHaveCount(0);
    await expect(page.locator('[data-audio-only-card]')).toBeVisible();
    await expect(page.locator('[data-prev-episode]')).toContainText('#1');
    await expect(page.locator('[data-next-episode]')).toHaveCount(0);

    await page.locator('[data-detail-audio-play]').click();
    await expect(page.locator('[data-player-dock]')).toBeVisible();
  });

  test('renders numbered key takeaways and clickable chapter timestamps that activate PersistentPlayer', async ({
    page,
  }) => {
    await page.route('https://cdn.cloudcasters.example/audio/*.mp3', async (route) => {
      await route.fulfill({ status: 200, contentType: 'audio/mpeg', body: silentMp3Bytes });
    });

    await page.goto('/episodios/ep-001-bem-vindo-ao-cloud-casters/');

    await expect(page.locator('[data-takeaways-section] li')).toHaveCount(3);
    const chapters = page.locator('[data-chapters-section] [data-chapter-jump]');
    await expect(chapters).toHaveCount(4);

    // Click chapter #2 -> activates PersistentPlayer for ep-001
    await chapters.nth(1).click();
    await expect(page.locator('[data-player-dock]')).toBeVisible();
    const activeSlug = await page.evaluate(
      () => window.__ccPlayerStore?.getSnapshot().activeEpisode?.slug,
    );
    expect(activeSlug).toBe('ep-001-bem-vindo-ao-cloud-casters');
  });
});
