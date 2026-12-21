import { expect, test } from '@playwright/test';
import { loadPtBrCatalog, stubR2Audio } from './helpers/catalog';

const catalog = loadPtBrCatalog();
const xpCount = catalog.published.filter((ep) => ep.data.category === 'xp').length;
const totalPublished = catalog.published.length;

test.describe('Episodes Archive (/episodios/)', () => {
  test('lists published episodes newest-first, filters by tag, and syncs live playing indicator', async ({
    page,
  }) => {
    await stubR2Audio(page);
    await page.goto('/episodios/');

    const items = page.locator('[data-episode-item]');
    await expect(items).toHaveCount(totalPublished);

    // Newest first; drafts excluded
    await expect(items.nth(0)).toContainText(catalog.latest.data.title);
    await expect(items.nth(1)).toContainText(catalog.secondRecent.data.title);
    for (const draft of catalog.drafts) {
      await expect(page.locator('body')).not.toContainText(draft.data.title);
    }

    // Filter by #finops -> only finops-tagged episodes remain visible
    await page.locator('[data-filter-tag="finops"]').click();
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(
      catalog.finopsEpisodes.length,
    );

    // Filter by #ai -> only ai-tagged episodes remain visible
    await page.locator('[data-filter-tag="ai"]').click();
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(
      catalog.aiEpisodes.length,
    );
    expect(catalog.aiEpisodes.length).toBeGreaterThan(0);

    // Reset via "Todos" tag chip
    await page.locator('[data-filter-tag="all"]').click();
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(totalPublished);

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
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(
      catalog.finopsEpisodes.length,
    );
    await expect(page.locator('[data-archive-count]')).toContainText(
      String(catalog.finopsEpisodes.length),
    );

    // Reset tag to all and search without diacritics ("resiliencia" -> matches "Resiliência")
    await page.locator('[data-filter-tag="all"]').click();
    const search = page.locator('[data-archive-search]');
    await search.fill('resiliencia');
    await expect(page.locator('[data-episode-item]:visible').first()).toBeVisible();

    // Non-matching search reveals empty state and Clear Filters resets search + tags
    await search.fill('termo-inexistente-xyz');
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(0);
    await expect(page.locator('[data-filter-empty]')).toBeVisible();

    await page.locator('[data-clear-filters]').click();
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(totalPublished);
    await expect(search).toHaveValue('');
  });

  test('filters by podcast category, supports ?category= deep link, searches by category, and exposes per-category RSS links', async ({
    page,
  }) => {
    await page.goto('/episodios/?category=xp');

    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(xpCount);
    await expect(page.locator('[data-episode-item]:visible').first()).toContainText(
      'Cloud Casters & XP',
    );

    // Switch to all categories and filter via search for "tech lake"
    await page.locator('[data-filter-category="all"]').click();
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(totalPublished);

    const search = page.locator('[data-archive-search]');
    await search.fill('tech lake');
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(1);

    // Clear filters resets category + search
    await page.locator('[data-filter-category="cloudcasters"]').click();
    await expect(page.locator('[data-filter-empty]')).toBeVisible();
    await page.locator('[data-clear-filters]').click();
    await expect(page.locator('[data-episode-item]:visible')).toHaveCount(totalPublished);

    // Per-category RSS links are visible on /episodios/
    const rssBar = page.locator('[data-rss-feeds-bar]');
    await expect(rssBar.locator('[data-rss-feed-link="all"]')).toHaveAttribute('href', '/rss.xml');
    await expect(rssBar.locator('[data-rss-feed-link="cloudcasters"]')).toHaveAttribute(
      'href',
      '/rss/cloudcasters.xml',
    );
    await expect(rssBar.locator('[data-rss-feed-link="xp"]')).toHaveAttribute(
      'href',
      '/rss/xp.xml',
    );
  });
});
