import { expect, test } from '@playwright/test';

test.describe('Static core pages (/sobre/, /privacidade/, /404)', () => {
  test('renders About page with mission, host monogram fallback, and subscribe platforms', async ({
    page,
  }) => {
    await page.goto('/sobre/');
    await expect(
      page.getByRole('heading', { name: 'Sobre o Cloud Casters', level: 1 }),
    ).toBeVisible();
    await expect(page.locator('[data-host-card]').first()).toContainText('Fabricio Sanchez');
    await expect(page.locator('[data-host-monogram]').first()).toHaveText('FS');
    await expect(page.locator('[data-track-subscribe="spotify"]')).toBeVisible();
  });

  test('renders LGPD Privacy page documenting GA4 and local-only localStorage keys', async ({
    page,
  }) => {
    await page.goto('/privacidade/');
    await expect(
      page.getByRole('heading', { name: 'Privacidade e Cookies (LGPD)', level: 1 }),
    ).toBeVisible();
    await expect(page.locator('main')).toContainText('cc-theme');
    await expect(page.locator('main')).toContainText('cc-consent');
    await expect(page.locator('main')).toContainText('cc-player-state');
  });

  test('serves branded 404 page with navigation back to Home and Episodes', async ({ page }) => {
    const response = await page.goto('/rota-inexistente-cloud-casters');
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole('heading', { name: 'Página não encontrada', level: 1 }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Voltar ao início' })).toHaveAttribute('href', '/');
    await expect(page.getByRole('link', { name: 'Explorar episódios' })).toHaveAttribute(
      'href',
      '/episodios/',
    );
  });
});
