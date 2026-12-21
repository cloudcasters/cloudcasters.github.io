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
    await expect(page.locator('[data-track-subscribe="apple"]')).toBeVisible();
    await expect(page.locator('[data-track-subscribe="rss"]')).toBeVisible();

    // Recent episodes grid includes second-most-recent episode within top 5
    const recent = page.locator('[data-recent-episodes]');
    await expect(recent).toContainText(catalog.secondRecent.data.title);

    // Clicking hero quick-play activates PersistentPlayer
    await page.locator('[data-hero-play]').click();
    await expect(page.locator('[data-player-dock]')).toBeVisible();
    await expect(page.locator('[data-player-dock]')).toContainText(catalog.latest.data.title);
  });

  test('renders both podcast hosts under "Quem faz o podcast"', async ({ page }) => {
    await page.goto('/');

    const hostCards = page.locator('[data-host-card]');
    await expect(hostCards).toHaveCount(2);

    await expect(hostCards.nth(0)).toContainText('Fabricio Sanchez');
    await expect(hostCards.nth(0).locator('[data-host-avatar]')).toHaveAttribute(
      'src',
      '/images/host-fabricio-sanchez.jpg',
    );

    await expect(hostCards.nth(1)).toContainText('Evilazaro Alves');
    await expect(hostCards.nth(1).locator('[data-host-avatar]')).toHaveAttribute(
      'src',
      '/images/host-evilazaro-alves.jpeg',
    );
    await expect(hostCards.nth(1).getByRole('link', { name: /GitHub/i })).toHaveAttribute(
      'href',
      'https://github.com/Evilazaro',
    );
    await expect(hostCards.nth(1).getByRole('link', { name: /LinkedIn/i })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/evilazaro/',
    );
  });

  test('renders Topics Bento and exclusive native FAQ accordion (<details name="cc-faq">)', async ({
    page,
  }) => {
    await page.goto('/');

    const topicsBento = page.locator('[data-topics-bento]');
    await expect(topicsBento).toBeVisible();
    await expect(topicsBento.locator('.cc-bento-card')).toHaveCount(6);
    const aiLink = topicsBento.locator('a[href="/episodios/?tag=ai"]');
    await expect(aiLink).toBeVisible();
    await expect(aiLink).toContainText('#ai');

    const faqItems = page.locator('[data-faq-section] details[name="cc-faq"]');
    await expect(faqItems).toHaveCount(4);
    await expect(faqItems.nth(0)).toHaveAttribute('open', '');
    await expect(faqItems.nth(1)).not.toHaveAttribute('open', '');

    // Opening second FAQ item automatically closes the first via native exclusive <details name>
    await faqItems.nth(1).locator('summary').click();
    await expect(faqItems.nth(1)).toHaveAttribute('open', '');
    await expect(faqItems.nth(0)).not.toHaveAttribute('open', '');
  });

  test('clicking header "Assinar" scrolls #subscribe completely below the sticky header', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/');

    if (isMobile) {
      await page.locator('[data-mobile-menu-toggle]').click();
      await page.locator('[data-mobile-drawer] a[href="/#subscribe"]').click();
    } else {
      await page.locator('header .cc-header-cta').click();
    }

    await expect(page).toHaveURL(/\/#subscribe$/);

    // Wait for smooth scroll to settle below the sticky header
    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const header = document.querySelector('header');
          const subscribe = document.getElementById('subscribe');
          const heading = subscribe?.querySelector('.cc-subscribe-heading');
          if (!header || !subscribe || !heading) return -1;
          return heading.getBoundingClientRect().top - header.getBoundingClientRect().bottom;
        });
      })
      .toBeGreaterThanOrEqual(8);

    const spotifyLink = page.locator('#subscribe [data-track-subscribe="spotify"]');
    await expect(spotifyLink).toBeVisible();
  });
});
