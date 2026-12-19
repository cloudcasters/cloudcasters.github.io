import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const silentMp3Bytes = readFileSync(resolve(process.cwd(), 'e2e/fixtures/silent.mp3'));

test.describe('Episodes Archive (/episodios/)', () => {
  test('lists published episodes newest-first, filters by tag, and syncs live playing indicator', async ({
    page,
  }) => {
    await page.route('https://cdn.cloudcasters.example/audio/*.mp3', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'audio/mpeg',
        body: silentMp3Bytes,
      });
    });

    await page.goto('/episodios/');

    const items = page.locator('[data-episode-item]');
    await expect(items).toHaveCount(2);

    // Newest first (#2 before #1); draft (#3) excluded
    await expect(items.nth(0)).toContainText('Episódio #2');
    await expect(items.nth(1)).toContainText('Episódio #1');
    await expect(page.locator('body')).not.toContainText('Rascunho: Observabilidade');

    // Filter by #finops -> only Episode #2 remains visible
    await page.locator('[data-filter-tag="finops"]').click();
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(1);
    await expect(page.locator('[data-episode-item]:visible').first()).toContainText('Episódio #2');

    // Reset via "Todos" tag chip
    await page.locator('[data-filter-tag="all"]').click();
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(2);

    // Clicking card play starts PersistentPlayer and flips card button to playing state
    const firstPlayBtn = items.nth(0).locator('[data-play-episode]');
    await firstPlayBtn.click();
    await expect(firstPlayBtn).toHaveAttribute('data-playing', 'true');
    await expect(page.locator('[data-player-dock]')).toBeVisible();
  });

  test('supports diacritic-folded keyword search, empty filter recovery, and ?tag= deep link', async ({
    page,
  }) => {
    await page.goto('/episodios/?tag=finops');

    // Deep-linked ?tag=finops pre-filters the list on load
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(1);
    await expect(page.locator('[data-archive-count]')).toContainText('1');

    // Reset tag to all and search without diacritics ("resiliencia" -> matches "Resiliência")
    await page.locator('[data-filter-tag="all"]').click();
    const search = page.locator('[data-archive-search]');
    await search.fill('resiliencia');
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(1);
    await expect(page.locator('[data-episode-item]:visible').first()).toContainText('Episódio #2');

    // Non-matching search reveals empty state and Clear Filters resets search + tags
    await search.fill('termo-inexistente-xyz');
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(0);
    await expect(page.locator('[data-filter-empty]')).toBeVisible();

    await page.locator('[data-clear-filters]').click();
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(2);
    await expect(search).toHaveValue('');
  });
});
