import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const silentMp3Bytes = readFileSync(resolve(process.cwd(), 'e2e/fixtures/silent.mp3'));

const fixtureEpisode = {
  slug: 'ep-001-bem-vindo-ao-cloud-casters',
  episodeNumber: 1,
  title: 'Bem-vindo ao Cloud Casters',
  audioUrl: 'https://audio.test/ep-001.mp3',
  coverImage: '/images/podcast-cover.svg',
  episodePath: '/episodios/ep-001-bem-vindo-ao-cloud-casters/',
};

test.describe('PersistentPlayer & Astro View Transitions', () => {
  test('stays hidden initially when no episode is active', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-player-dock]')).toHaveCount(0);
    await expect(page.locator('[data-player-minimized]')).toHaveCount(0);
  });

  test('keeps the exact <audio> element mounted across Astro View Transitions and restores state after reload', async ({
    page,
  }) => {
    await page.route('https://audio.test/ep-001.mp3', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'audio/mpeg',
        body: silentMp3Bytes,
      });
    });

    await page.goto('/');

    // Wait for PersistentPlayer island to mount and expose store
    await page.waitForFunction(() => Boolean(window.__ccPlayerStore));

    await page.evaluate((ep) => {
      window.__ccPlayerStore?.playEpisode(ep, 'hero');
    }, fixtureEpisode);

    await expect(page.locator('[data-player-dock]')).toBeVisible();
    await expect(page.locator('[data-player-dock]')).toContainText(fixtureEpisode.title);

    // Tag the mounted <audio> DOM node before navigating via Astro ClientRouter
    await page.evaluate(() => {
      const audio = document.querySelector<HTMLAudioElement>('[data-persistent-audio]');
      if (!audio) throw new Error('Missing audio element');
      (window as unknown as { __audioRefBefore?: HTMLAudioElement }).__audioRefBefore = audio;
    });

    // Cycle playback speed to 1.5x (1 -> 1.25 -> 1.5)
    const speedBtn = page.locator('[data-player-speed]');
    await speedBtn.click();
    await speedBtn.click();
    await expect(speedBtn).toHaveText('1.5x');

    // Trigger a real Astro View Transition via a same-origin anchor link
    await page.evaluate(() => {
      const link = document.createElement('a');
      link.href = '/?view=transition-check';
      link.id = 'test-transition-link';
      link.textContent = 'Transition check';
      document.querySelector('main')?.appendChild(link);
    });
    await page.locator('#test-transition-link').click();
    await expect(page).toHaveURL(/\?view=transition-check/);

    // Verify transition:persist preserved the EXACT same <audio> element instance
    const sameAudioElement = await page.evaluate(() => {
      const audioNow = document.querySelector<HTMLAudioElement>('[data-persistent-audio]');
      const audioBefore = (window as unknown as { __audioRefBefore?: HTMLAudioElement })
        .__audioRefBefore;
      return Boolean(audioNow && audioBefore && audioNow === audioBefore);
    });
    expect(sameAudioElement).toBe(true);
    await expect(page.locator('[data-player-speed]')).toHaveText('1.5x');

    // Test minimize and expand
    await page.getByRole('button', { name: 'Minimizar player' }).click();
    await expect(page.locator('[data-player-minimized]')).toBeVisible();
    await page.getByRole('button', { name: 'Expandir player' }).click();
    await expect(page.locator('[data-player-dock]')).toBeVisible();

    // Reload browser and confirm cc-player-state restores episode and 1.5x speed
    await page.reload();
    await expect(page.locator('[data-player-dock]')).toBeVisible();
    await expect(page.locator('[data-player-dock]')).toContainText(fixtureEpisode.title);
    await expect(page.locator('[data-player-speed]')).toHaveText('1.5x');
  });

  test('shows inline pt-BR error banner on broken audio URL and recovers on retry', async ({
    page,
  }) => {
    let shouldFail = true;
    await page.route('https://audio.test/ep-broken.mp3', async (route) => {
      if (shouldFail) {
        await route.fulfill({ status: 404, body: 'Not Found' });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'audio/mpeg',
          body: silentMp3Bytes,
        });
      }
    });

    await page.goto('/');
    await page.waitForFunction(() => Boolean(window.__ccPlayerStore));

    await page.evaluate((ep) => {
      window.__ccPlayerStore?.playEpisode(
        { ...ep, slug: 'ep-broken', audioUrl: 'https://audio.test/ep-broken.mp3' },
        'detail',
      );
    }, fixtureEpisode);

    await expect(page.locator('[data-player-error]')).toBeVisible();
    await expect(page.locator('[data-player-error]')).toContainText(
      'Não foi possível carregar o áudio.',
    );

    shouldFail = false;
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.locator('[data-player-error]')).toHaveCount(0);
  });
});
