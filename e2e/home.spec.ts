import { expect, test } from '@playwright/test';
import { loadPtBrCatalog, stubR2Audio } from './helpers/catalog';

const catalog = loadPtBrCatalog();

test.describe('Home page (/)', () => {
  test('showcases latest published episode in hero, hides drafts, and starts PersistentPlayer from quick-play', async ({
    page,
  }) => {
    await stubR2Audio(page);
    await page.goto('/');

    // Hero shows latest non-draft episode, never draft sentinel
    const featured = page.locator('[data-hero-featured]');
    await expect(featured).toContainText(`Episódio #${catalog.latest.data.episodeNumber}`);
    await expect(featured).toContainText(catalog.latest.data.title);
    for (const draft of catalog.drafts) {
      await expect(page.locator('body')).not.toContainText(draft.data.title);
    }

    // Subscribe platform bar renders tracked links
    await expect(page.locator('[data-track-subscribe="spotify"]')).toBeVisible();
    await expect(page.locator('[data-track-subscribe="youtube"]')).toBeVisible();
    await expect(page.locator('[data-track-subscribe="rss"]')).toBeVisible();

    // Recent episodes grid includes second-most-recent episode within top 5
    const recent = page.locator('[data-recent-episodes]');
    await expect(recent).toContainText(catalog.secondRecent.data.title);

    // Clicking hero quick-play activates PersistentPlayer
    await page.locator('[data-hero-play]').click();
    await expect(page.locator('[data-player-dock]')).toBeVisible();
    await expect(page.locator('[data-player-dock]')).toContainText(catalog.latest.data.title);
  });

  test('renders Topics Bento and exclusive native FAQ accordion (<details name="cc-faq">)', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page.locator('[data-topics-bento]')).toBeVisible();

    const faqItems = page.locator('[data-faq-section] details[name="cc-faq"]');
    await expect(faqItems).toHaveCount(4);
    await expect(faqItems.nth(0)).toHaveAttribute('open', '');
    await expect(faqItems.nth(1)).not.toHaveAttribute('open', '');

    // Opening second FAQ item automatically closes the first via native exclusive <details name>
    await faqItems.nth(1).locator('summary').click();
    await expect(faqItems.nth(1)).toHaveAttribute('open', '');
    await expect(faqItems.nth(0)).not.toHaveAttribute('open', '');
  });
});
