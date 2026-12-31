import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const html = await readFile(resolve('dist/index.html'));
const server = createServer((request, response) => {
  const path = new URL(request.url || '/', 'http://127.0.0.1').pathname;
  if (path !== '/' && path !== '/raxorinne/' && path !== '/raxorinne/index.html') {
    response.writeHead(404).end('Not found');
    return;
  }
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
});
await new Promise((resolveListen, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolveListen);
});
const address = server.address();
if (!address || typeof address === 'string')
  throw new Error('Production test server failed to start.');

const executablePath =
  process.env.CHROME_PATH ||
  [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].find(existsSync);
const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
});
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const pageErrors = [];
  const failedRequests = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('requestfailed', (request) => {
    failedRequests.push({ url: request.url(), error: request.failure()?.errorText });
  });
  await page.addInitScript(() => {
    localStorage.setItem(
      'raxorinne.1.settings',
      JSON.stringify({ mode: 1, seed: 'raxorinne', ghost: false, sound: false, quality: 0 }),
    );
  });
  await page.goto(`http://127.0.0.1:${address.port}/raxorinne/?e2e=1`);
  await page.getByRole('button', { name: 'Start race' }).click();
  await page.waitForFunction(() => window.__raxorinneE2E?.().scene === 'drive');
  await page.waitForFunction(() => (window.__raxorinneE2E?.().count ?? 1) <= 0);

  const state = () => page.evaluate(() => window.__raxorinneE2E?.());
  const observeFor = async (keys, milliseconds, sampleEvery = 35) => {
    for (const key of keys) await page.keyboard.down(key);
    const samples = [];
    const end = Date.now() + milliseconds;
    while (Date.now() < end) {
      const current = await state();
      if (current?.player) samples.push(current.player);
      await page.waitForTimeout(sampleEvery);
    }
    for (const key of keys) await page.keyboard.up(key);
    return samples;
  };
  const describe = (samples) => {
    const frontLoads = samples.map((p) => (p.wheels[0].normalLoad + p.wheels[1].normalLoad) / 2);
    const contacts = samples.map((p) => p.wheels.filter((wheel) => wheel.contact).length);
    return {
      samples: samples.length,
      speedStart: samples[0]?.v ?? 0,
      speedEnd: samples.at(-1)?.v ?? 0,
      pitchMin: Math.min(...samples.map((p) => p.pitch)),
      pitchMax: Math.max(...samples.map((p) => p.pitch)),
      pitchAtAcceleration: samples.find((p) => p.accelerationLong > 1)?.pitch ?? null,
      pitchAtBraking: samples.find((p) => p.accelerationLong < -1)?.pitch ?? null,
      frontLoadMin: Math.min(...frontLoads),
      allFourContactRatio:
        contacts.filter((count) => count === 4).length / Math.max(1, contacts.length),
      peakAbsYaw: Math.max(...samples.map((p) => Math.abs(p.yaw))),
      peakAbsLat: Math.max(...samples.map((p) => Math.abs(p.lat))),
      peakAbsSlipAngle: Math.max(
        ...samples.map((p) => Math.abs(Math.atan2(p.lat, Math.max(6, Math.abs(p.v))))),
      ),
      peakAbsYawRate: Math.max(...samples.map((p) => Math.abs(p.yawRate))),
      peakAbsX: Math.max(...samples.map((p) => Math.abs(p.x))),
    };
  };
  const shortState = (current) => {
    const player = current?.player;
    return player
      ? {
          s: player.s,
          x: player.x,
          v: player.v,
          lat: player.lat,
          yaw: player.yaw,
          yawRate: player.yawRate,
          pitch: player.pitch,
          gear: player.gear,
          wheelContacts: player.wheels.filter((wheel) => wheel.contact).length,
        }
      : null;
  };

  const launch = await observeFor(['w'], 1800);
  const cruise = await observeFor(['w'], 900);
  const braking = await observeFor(['s'], 850);
  const turn = await observeFor(['w', 'd'], 700);
  const countersteer = await observeFor(['w', 'a'], 700);
  await page.keyboard.down('s');
  const stopStarted = Date.now();
  const stoppingSamples = [];
  while (Math.abs((await state())?.player?.v ?? 100) >= 0.65 && Date.now() - stopStarted < 7000) {
    const current = await state();
    if (current?.player) stoppingSamples.push(current.player);
    await page.waitForTimeout(30);
  }
  const stopMilliseconds = Date.now() - stopStarted;
  await page.keyboard.up('s');
  const stopped = await state();
  await page.screenshot({ path: 'test-results/driving-feel-production.png' });
  const reverseSelectStarted = Date.now();
  await page.keyboard.down('r');
  await page.waitForFunction(() => window.__raxorinneE2E?.().player?.gear === -1, {
    timeout: 3000,
  });
  const reverseSelectMilliseconds = Date.now() - reverseSelectStarted;
  await page.keyboard.up('r');
  const reverseStart = await state();
  const reverseDrive = await observeFor(['w'], 650);
  await page.screenshot({ path: 'test-results/driving-reverse-indicator.png' });
  const rKeyResult = reverseStart;
  await page.keyboard.press('t');
  const recovered = await state();

  console.log(
    JSON.stringify(
      {
        launch: describe(launch),
        cruise: describe(cruise),
        braking: describe(braking),
        turn: describe(turn),
        countersteer: describe(countersteer),
        stopping: describe(stoppingSamples),
        stopMilliseconds,
        oldReverseSelectMilliseconds: reverseSelectMilliseconds,
        stopped: shortState(stopped),
        reverseStart: shortState(reverseStart),
        reverseDrive: describe(reverseDrive),
        rKeyResult: shortState(rKeyResult),
        recovered: shortState(recovered),
        pageErrors,
        failedRequests,
      },
      null,
      2,
    ),
  );
  assert.ok(
    launch.some((player) => player.accelerationLong > 1 && player.pitch > 0.004),
    'Acceleration should pitch the nose up slightly instead of driving it into the road.',
  );
  assert.ok(
    braking.some((player) => player.accelerationLong < -1 && player.pitch < -0.004),
    'Braking should pitch the nose down slightly instead of lifting it.',
  );
  assert.ok(
    Math.max(...launch.map((player) => Math.abs(player.pitch))) < 0.08,
    'Normal launch pitch must stay small and playable.',
  );
  assert.ok(
    describe(launch).allFourContactRatio > 0.98 &&
      describe(stoppingSamples).allFourContactRatio > 0.98,
    'The chassis should keep all four wheels planted during launch and braking.',
  );
  assert.ok(
    Math.abs(stopped?.player?.yawRate ?? 10) < 2.2 && Math.abs(stopped?.player?.lat ?? 100) < 8,
    'The default stability control should arrest yaw and lateral slide during a stop.',
  );
  const controlStress = [...turn, ...countersteer, ...stoppingSamples, ...reverseDrive];
  assert.ok(
    Math.max(...controlStress.map((player) => Math.abs(player.yawRate))) <= 1.06 &&
      Math.max(
        ...controlStress.map((player) =>
          Math.abs(Math.atan2(player.lat, Math.max(6, Math.abs(player.v)))),
        ),
      ) <= 0.33,
    'Yaw rate and sideslip must remain inside the always-on recovery envelope.',
  );
  assert.equal(rKeyResult?.player?.gear, -1, 'R should select reverse, not recover the car.');
  assert.ok(
    (reverseDrive.at(-1)?.v ?? 0) < -3.2,
    'Reverse should reach a useful backing speed promptly.',
  );
  assert.equal(recovered?.player?.gear, 1, 'T should recover the car back into forward drive.');
  assert.deepEqual(pageErrors, [], 'The production page should have no runtime errors.');
  assert.deepEqual(failedRequests, [], 'The production game should not request missing resources.');
  await context.close();
} finally {
  await browser.close();
  server.closeAllConnections();
  await new Promise((resolveClose) => server.close(resolveClose));
}
