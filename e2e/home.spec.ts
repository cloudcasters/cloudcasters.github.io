import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const silentMp3Bytes = readFileSync(resolve(process.cwd(), 'e2e/fixtures/silent.mp3'));

test.describe('Home page (/)', () => {
  test('showcases latest published episode in hero, hides drafts, and starts PersistentPlayer from quick-play', async ({
    page,
  }) => {
    await page.route('https://cdn.cloudcasters.example/audio/*.mp3', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'audio/mpeg',
        body: silentMp3Bytes,
      });
    });

    await page.goto('/');

    // Hero shows latest non-draft episode (#2), not draft (#3)
    const featured = page.locator('[data-hero-featured]');
    await expect(featured).toContainText('Episódio #2');
    await expect(featured).toContainText('Arquitetura Cloud-Native na Prática');
    await expect(page.locator('body')).not.toContainText('Rascunho: Observabilidade');

    // Subscribe platform bar renders tracked links
    await expect(page.locator('[data-track-subscribe="spotify"]')).toBeVisible();
    await expect(page.locator('[data-track-subscribe="youtube"]')).toBeVisible();
    await expect(page.locator('[data-track-subscribe="rss"]')).toBeVisible();

    // Recent episodes grid includes episode #1
    const recent = page.locator('[data-recent-episodes]');
    await expect(recent).toContainText('Bem-vindo ao Cloud Casters');

    // Clicking hero quick-play activates PersistentPlayer
    await page.locator('[data-hero-play]').click();
    await expect(page.locator('[data-player-dock]')).toBeVisible();
    await expect(page.locator('[data-player-dock]')).toContainText(
      'Arquitetura Cloud-Native na Prática',
    );
  });
});
