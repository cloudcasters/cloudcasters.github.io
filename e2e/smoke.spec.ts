import { expect, test } from '@playwright/test';

test('renders the bootstrap home page in pt-BR', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await expect(page.getByRole('heading', { name: 'Cloud Casters', level: 1 })).toBeVisible();
});
