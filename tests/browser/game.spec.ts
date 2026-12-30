import { expect, test, type Page } from '@playwright/test';

type E2EState = {
  scene: string;
  player: { s: number; v: number; gear: number; yaw: number; roll: number } | null;
};

async function readGameState(page: Page): Promise<E2EState> {
  return page.evaluate(() => {
    const observe = (window as Window & { __raxorinneE2E?: () => E2EState }).__raxorinneE2E;
    if (!observe) throw new Error('Raxorinne E2E observer is unavailable.');
    return observe();
  });
}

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

test('drives forward, selects reverse at a stop, and recovers', async ({ page }) => {
  test.setTimeout(60_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    localStorage.setItem('raxorinne.1.settings', JSON.stringify({ mode: 1, ghost: false }));
  });
  await page.goto('/?e2e=1');
  await page.context().setOffline(true);
  await page.getByRole('button', { name: /start race/i }).click();
  await page.keyboard.down('w');
  await expect
    .poll(async () => (await readGameState(page)).player?.s ?? 0, { timeout: 15_000 })
    .toBeGreaterThan(8);
  await page.keyboard.up('w');

  const forward = (await readGameState(page)).player;
  expect(forward).not.toBeNull();
  if (!forward) throw new Error('Player state is unavailable after starting the race.');
  expect((await readGameState(page)).scene).toBe('drive');
  expect(forward.v).toBeGreaterThan(5);
  await page.screenshot({ path: test.info().outputPath('race-driving.png') });

  await page.keyboard.down('s');
  await expect
    .poll(async () => Math.abs((await readGameState(page)).player?.v ?? 100), { timeout: 15_000 })
    .toBeLessThan(0.65);
  await page.keyboard.up('s');
  await page.keyboard.press('v');
  await expect
    .poll(async () => (await readGameState(page)).player?.gear, { timeout: 5_000 })
    .toBe(-1);
  const reverseStart = (await readGameState(page)).player;
  if (!reverseStart) throw new Error('Player state is unavailable after selecting reverse.');

  await page.keyboard.down('w');
  await expect
    .poll(async () => (await readGameState(page)).player?.v ?? 0, { timeout: 10_000 })
    .toBeLessThan(-0.5);
  await page.keyboard.up('w');
  const backwards = (await readGameState(page)).player;
  if (!backwards) throw new Error('Player state is unavailable after reversing.');
  expect(backwards.s, JSON.stringify({ reverseStart, backwards })).toBeLessThan(reverseStart.s);

  await page.keyboard.press('r');
  const recovered = (await readGameState(page)).player;
  expect(recovered).not.toBeNull();
  if (!recovered) throw new Error('Player state is unavailable after recovery.');
  expect(recovered.gear).toBe(1);
  expect(Math.abs(recovered.v)).toBeLessThan(0.1);
  expect(Math.abs(recovered.roll)).toBeLessThan(0.01);
  expect(Math.abs(recovered.s - backwards.s)).toBeLessThan(2);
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
