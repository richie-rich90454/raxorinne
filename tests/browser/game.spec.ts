import { expect, test, type Page } from '@playwright/test';
import { build, preview } from 'vite';

type PreviewServerInstance = Awaited<ReturnType<typeof preview>>;
let productionServer: PreviewServerInstance | null = null;

test.beforeAll(async () => {
  await build();
  productionServer = await preview({
    logLevel: 'error',
    preview: { host: '127.0.0.1', port: 4187, strictPort: true },
  });
});

test.afterAll(async () => {
  const server = productionServer;
  if (!server) return;
  server.httpServer.closeAllConnections();
  await new Promise<void>((resolve, reject) => {
    server.httpServer.close((error) => (error ? reject(error) : resolve()));
  });
  productionServer = null;
});

type E2EState = {
  scene: string;
  elapsed: number;
  aiContacts: number;
  lastAiContact: {
    a: number;
    b: number;
    closingSpeed: number;
    impulse: number;
    gap: number;
    sideGap: number;
  } | null;
  finishStandings: {
    id: number;
    name: string;
    place: number;
    distance: number;
    speed: number;
    finished: boolean;
  }[];
  traffic: { v: number }[];
  player: { s: number; v: number; gear: number; yaw: number; roll: number; steer: number } | null;
  finishRace: () => void;
};

type QAWindow = Window & {
  __qaGamepad: { axes: number[]; buttons: { value: number }[] };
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
  await page.keyboard.down('r');
  try {
    await expect
      .poll(async () => (await readGameState(page)).player?.gear, { timeout: 5_000 })
      .toBe(-1);
  } finally {
    await page.keyboard.up('r');
  }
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

  await page.keyboard.press('t');
  const recovered = (await readGameState(page)).player;
  expect(recovered).not.toBeNull();
  if (!recovered) throw new Error('Player state is unavailable after recovery.');
  expect(recovered.gear).toBe(1);
  expect(Math.abs(recovered.v)).toBeLessThan(0.1);
  expect(Math.abs(recovered.roll)).toBeLessThan(0.01);
  expect(Math.abs(recovered.s - backwards.s)).toBeLessThan(2);
  expect(pageErrors).toEqual([]);
});

test('AI rivals keep clear and the sprint results show every place', async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    localStorage.setItem('raxorinne.1.settings', JSON.stringify({ mode: 0, ghost: false }));
  });
  await page.goto('/?e2e=1');
  await page.getByRole('button', { name: /start race/i }).click();
  await expect
    .poll(async () => (await readGameState(page)).elapsed, { timeout: 25_000 })
    .toBeGreaterThan(14);

  const racing = await readGameState(page),
    speeds = racing.traffic.map((driver) => driver.v);
  expect(racing.traffic).toHaveLength(7);
  expect(Math.max(...speeds) - Math.min(...speeds)).toBeGreaterThan(1.5);
  expect(
    racing.aiContacts,
    JSON.stringify({ lastAiContact: racing.lastAiContact, traffic: racing.traffic }),
  ).toBe(0);

  await page.evaluate(() => {
    const observe = (window as Window & { __raxorinneE2E?: () => E2EState }).__raxorinneE2E;
    if (!observe) throw new Error('Raxorinne E2E observer is unavailable.');
    observe().finishRace();
  });
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'results');
  const places = await page
    .locator('.finish-row')
    .evaluateAll((rows) => rows.map((row) => Number(row.getAttribute('data-place'))));
  expect(places).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  await expect(page.locator('.finish-board')).toContainText('YOU');
  await expect(page.locator('.finish-board')).toContainText('+');
  await page.screenshot({
    path: test.info().outputPath('sprint-results-leaderboard.png'),
    fullPage: true,
  });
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

test('recovers from out-of-range saved settings without breaking startup', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem(
      'raxorinne.1.settings',
      JSON.stringify({ car: 99, mode: -1, course: 99, bends: 12, length: 90, paint: [] }),
    );
  });
  await page.goto('/?e2e=1');
  await page.waitForFunction(() => typeof window.__raxorinneE2E === 'function', null, {
    timeout: 5000,
  });
  await page.getByRole('button', { name: /start race/i }).click();
  await expect(page.locator('body')).toHaveAttribute('data-scene', 'drive');
  const state = await readGameState(page);
  expect(state.car).toBe(0);
  expect(state.mode).toBe(0);
  expect(state.course).toBe(0);
  expect(pageErrors).toEqual([]);
});

test('gamepad controls drive, steer, select reverse, and recover', async ({ page }) => {
  test.setTimeout(60_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.addInitScript(() => {
    const gamepad = {
      connected: true,
      axes: [0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
    };
    Object.defineProperty(window, '__qaGamepad', { value: gamepad });
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => [gamepad],
    });
    localStorage.setItem('raxorinne.1.settings', JSON.stringify({ mode: 1, ghost: false }));
  });
  await page.goto('/?e2e=1');
  await page.getByRole('button', { name: /start race/i }).click();
  await page.waitForFunction(() => (window.__raxorinneE2E?.().count ?? 1) <= 0);

  const setInput = (buttons: Record<number, number>, axis?: number) =>
    page.evaluate(
      ({ buttons, axis }) => {
        const gamepad = (window as QAWindow).__qaGamepad;
        for (const [index, value] of Object.entries(buttons)) {
          const button = gamepad.buttons[Number(index)];
          if (button) button.value = value;
        }
        if (axis !== undefined) gamepad.axes[0] = axis;
      },
      { buttons, axis },
    );
  await setInput({ 7: 1 });
  await expect
    .poll(async () => (await readGameState(page)).player?.s ?? 0, { timeout: 15_000 })
    .toBeGreaterThan(8);

  await setInput({ 7: 0, 6: 1 });
  await expect
    .poll(async () => Math.abs((await readGameState(page)).player?.v ?? 100), { timeout: 15_000 })
    .toBeLessThan(0.65);
  await setInput({ 6: 0, 12: 1 });
  await expect.poll(async () => (await readGameState(page)).player?.gear).toBe(-1);
  await setInput({ 12: 0 }, 0.8);
  await expect
    .poll(async () => (await readGameState(page)).player?.steer ?? 0)
    .toBeGreaterThan(0.1);
  await setInput({ 8: 1 }, 0);
  await expect.poll(async () => (await readGameState(page)).player?.gear).toBe(1);
  expect(Math.abs((await readGameState(page)).player?.v ?? 1)).toBeLessThan(0.1);
  expect(pageErrors).toEqual([]);
});

test('all four event modes start and advance in the production build', async ({ page }) => {
  test.setTimeout(60_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  for (const mode of [0, 1, 2, 3]) {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.evaluate((selectedMode) => {
      localStorage.setItem(
        'raxorinne.1.settings',
        JSON.stringify({ mode: selectedMode, length: 0, ghost: false, quality: 0 }),
      );
    }, mode);
    await page.goto('/?e2e=1');
    await page.getByRole('button', { name: /start race/i }).click();
    await page.waitForFunction(() => (window.__raxorinneE2E?.().count ?? 1) <= 0);
    await page.keyboard.down('w');
    await expect
      .poll(async () => (await readGameState(page)).elapsed, { timeout: 10_000 })
      .toBeGreaterThan(1);
    await expect
      .poll(async () => (await readGameState(page)).player?.s ?? 0, { timeout: 10_000 })
      .toBeGreaterThan(5);
    await page.keyboard.up('w');
    const state = await readGameState(page);
    expect(state.mode).toBe(mode);
    expect(state.scene).toBe('drive');
    expect(state.player?.s ?? 0).toBeGreaterThan(5);
  }

  expect(pageErrors).toEqual([]);
});
