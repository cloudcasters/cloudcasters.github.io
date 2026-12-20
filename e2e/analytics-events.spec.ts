import { expect, test } from '@playwright/test';
import { loadPtBrCatalog, stubR2Audio } from './helpers/catalog';

const catalog = loadPtBrCatalog();

test.describe('Custom GA4 Telemetry Events', () => {
  test('fires audio, subscribe, resource, and theme events (plus video events when youtubeId is present) into window.dataLayer', async ({
    page,
  }) => {
    await stubR2Audio(page);
    await page.route('https://www.youtube-nocookie.com/embed/*', async (route) => {
      await route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' });
    });
    await page.route('https://www.youtube.com/iframe_api', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `
          window.YT = {
            PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2 },
            Player: function(_el, opts) {
              window.__ytFirePlay = function() { opts.events.onStateChange({ data: 1 }); };
              window.__ytFireEnd = function() { opts.events.onStateChange({ data: 0 }); };
              this.pauseVideo = function() {};
              this.destroy = function() {};
              this.getCurrentTime = function() { return 50; };
              this.getDuration = function() { return 100; };
            }
          };
          if (typeof window.onYouTubeIframeAPIReady === 'function') window.onYouTubeIframeAPIReady();
        `,
      });
    });

    const targetEp = catalog.videoEpisode ?? catalog.withResources;
    await page.goto(targetEp.path);

    // Prevent external navigation when clicking outbound links
    await page.evaluate(() => {
      document.addEventListener(
        'click',
        (ev) => {
          const anchor = (ev.target as HTMLElement | null)?.closest('a[target="_blank"]');
          if (anchor) ev.preventDefault();
        },
        true,
      );
    });

    // 1. Theme toggle
    await page.locator('[data-theme-toggle]').click();

    // 2. Subscribe platform click
    await page.locator('[data-track-subscribe="spotify"]').first().click();

    // 3. Resource link click
    await page.locator('[data-track-resource]').first().click();

    // 4. Audio play + speed change + pause
    const playSelector = targetEp.data.youtubeId
      ? '[data-media-audio-play]'
      : '[data-detail-audio-play]';
    await page.locator(playSelector).click();
    await expect(page.locator('[data-player-dock]')).toBeVisible();
    await page.locator('[data-player-speed]').click();
    await page.locator('[data-player-play-toggle]').click();

    // 5. Media mode toggle + YouTube watch events when a video episode is present
    if (targetEp.data.youtubeId) {
      await page.locator('[data-media-tab="video"]').click();
      await page.waitForFunction(
        () =>
          typeof (window as unknown as { __ytFirePlay?: () => void }).__ytFirePlay === 'function',
      );
      await page.evaluate(() => {
        (window as unknown as { __ytFirePlay?: () => void }).__ytFirePlay?.();
        (window as unknown as { __ytFireEnd?: () => void }).__ytFireEnd?.();
      });
    }

    const recordedEvents = await page.evaluate(() =>
      (window.dataLayer ?? [])
        .map((entry) => Array.from(entry as ArrayLike<unknown>))
        .filter((args) => args[0] === 'event')
        .map((args) => ({ name: args[1], params: args[2] })),
    );

    const names = recordedEvents.map((e) => e.name);
    expect(names).toContain('theme_toggle');
    expect(names).toContain('subscribe_click');
    expect(names).toContain('resource_click');
    expect(names).toContain('audio_play');
    expect(names).toContain('audio_speed_change');
    expect(names).toContain('audio_pause');
    if (targetEp.data.youtubeId) {
      expect(names).toContain('media_mode_toggle');
      expect(names).toContain('video_watch_start');
      expect(names).toContain('video_watch_progress');
    }
  });
});
