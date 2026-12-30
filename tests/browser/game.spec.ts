import { expect, test } from '@playwright/test';

test('captures the Raxorinne home screen at social preview size', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.goto('/');
  await expect(page).toHaveTitle('Raxorinne — 3D Arcade Racing');
  await expect(page.getByRole('button', { name: /start race/i })).toBeVisible();
  await expect(page.locator('#error')).toBeHidden();
  await page.screenshot({
    path: test.info().outputPath('raxorinne-home.png'),
    fullPage: false,
  });
});

test('starts a race from the home screen', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page).toHaveTitle('Raxorinne — 3D Arcade Racing');
  await expect(page.getByRole('button', { name: /start race/i })).toBeVisible();
  await expect(page.locator('#error')).toBeHidden();

  await page.getByRole('button', { name: /start race/i }).click();
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'drive');
  await expect(page.locator('#error')).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test('copies saved settings from the former storage namespace', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('switchtide.1.settings', JSON.stringify({ volume: 17, sound: false }));
  });

  await page.goto('/');
  const migrated = await page.evaluate(() => localStorage.getItem('raxorinne.1.settings'));

  expect(migrated).not.toBeNull();
  expect(JSON.parse(migrated ?? '{}')).toMatchObject({ volume: 17, sound: false });
});
