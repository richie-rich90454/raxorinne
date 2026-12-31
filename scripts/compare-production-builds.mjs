import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const baselineHtml = process.env.RAXORINNE_BASELINE_HTML;
if (!baselineHtml) throw new Error('Set RAXORINNE_BASELINE_HTML to the baseline dist/index.html.');

const builds = [
  { name: 'main', html: await readFile(baselineHtml), port: 4192 },
  {
    name: 'candidate',
    html: await readFile(resolve(process.cwd(), 'dist', 'index.html')),
    port: 4193,
  },
];
const servers = [];
const outputDir = resolve(process.cwd(), 'test-results', 'production-compare');
await mkdir(outputDir, { recursive: true });

for (const build of builds) {
  const server = createServer((request, response) => {
    const pathname = new URL(request.url || '/', 'http://127.0.0.1').pathname;
    if (pathname === '/' || pathname === '/raxorinne/' || pathname === '/raxorinne/index.html') {
      response.writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
      });
      response.end(build.html);
      return;
    }
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('Not found');
  });
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(build.port, '127.0.0.1', resolveListen);
  });
  servers.push(server);
}

const installedBrowser =
  process.env.CHROME_PATH ||
  [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].find(existsSync);
let browser;

async function readState(page) {
  return page.evaluate(() => window.__raxorinneE2E?.());
}

async function waitFor(page, predicate, description, timeout = 30_000) {
  await page.waitForFunction(predicate, null, { timeout });
  const state = await readState(page);
  if (!state) throw new Error(`${description}: the game observer was unavailable.`);
  return state;
}

function describe(samples) {
  const summarize = (sample) => ({
    speed: sample?.v ?? 0,
    lateralSpeed: sample?.lat ?? 0,
    lateralPosition: sample?.x ?? 0,
    heading: sample?.yaw ?? 0,
    yawRate: sample?.yawRate ?? 0,
    longitudinalAcceleration: sample?.accelerationLong ?? null,
    lateralAcceleration: sample?.accelerationLat ?? null,
    braking: sample?.braking ?? null,
    boosting: sample?.boosting ?? null,
    charge: sample?.charge ?? null,
    gear: sample?.gear ?? null,
    maxWheelSlip: sample?.wheels
      ? Math.max(...sample.wheels.map((wheel) => Math.hypot(wheel.slipRatio, wheel.slipAngle)))
      : null,
  });
  return {
    samples: samples.length,
    start: summarize(samples[0]),
    end: summarize(samples.at(-1)),
    speedStart: samples[0]?.v ?? 0,
    speedEnd: samples.at(-1)?.v ?? 0,
    peakYawRate: Math.max(0, ...samples.map((sample) => Math.abs(sample.yawRate ?? 0))),
    peakLateralSpeed: Math.max(0, ...samples.map((sample) => Math.abs(sample.lat ?? 0))),
    peakLateralPosition: Math.max(0, ...samples.map((sample) => Math.abs(sample.x ?? 0))),
    peakHeadingError: Math.max(0, ...samples.map((sample) => Math.abs(sample.yaw ?? 0))),
  };
}

async function captureCars(build) {
  for (let car = 0; car < 3; car++) {
    const context = await browser.newContext({ viewport: { width: 1200, height: 760 } });
    const page = await context.newPage();
    await page.addInitScript((carId) => {
      localStorage.setItem(
        'raxorinne.1.settings',
        JSON.stringify({ car: carId, course: 0, mode: 1, seed: 'baseline-compare', sound: false }),
      );
    }, car);
    await page.goto(`http://127.0.0.1:${build.port}/raxorinne/?e2e=1`);
    await page.waitForTimeout(350);
    await page.screenshot({ path: resolve(outputDir, `${build.name}-car-${car}.png`) });
    await context.close();
  }
}

async function drive(build) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  const failedRequests = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('requestfailed', (request) => {
    failedRequests.push({ url: request.url(), error: request.failure()?.errorText });
  });

  try {
    await page.addInitScript(() => {
      localStorage.setItem(
        'raxorinne.1.settings',
        JSON.stringify({
          mode: 1,
          car: 0,
          course: 0,
          rain: false,
          seed: 'baseline-compare',
          ghost: false,
        }),
      );
    });
    await page.goto(`http://127.0.0.1:${build.port}/raxorinne/?e2e=1`, { waitUntil: 'load' });
    await page.waitForTimeout(350);
    await page.screenshot({ path: resolve(outputDir, `${build.name}-drive-start.png`) });
    await page.getByRole('button', { name: /start race/i }).click();
    await context.setOffline(true);
    await page.waitForFunction(() => {
      const state = window.__raxorinneE2E?.();
      return state?.scene === 'drive' && state.count <= 0;
    });

    await page.keyboard.down('w');
    const oneSecond = await waitFor(
      page,
      () => (window.__raxorinneE2E?.().elapsed ?? 0) >= 1,
      'One-second throttle check',
    );
    const threeSeconds = await waitFor(
      page,
      () => (window.__raxorinneE2E?.().elapsed ?? 0) >= 3,
      'Three-second throttle check',
    );
    await page.keyboard.up('w');

    const sampleFor = async (keys, duration) => {
      for (const key of keys) await page.keyboard.down(key);
      const samples = [],
        until = Date.now() + duration;
      while (Date.now() < until) {
        const state = await readState(page);
        if (state?.player) samples.push(state.player);
        await page.waitForTimeout(40);
      }
      for (const key of keys) await page.keyboard.up(key);
      return samples;
    };
    const turn = await sampleFor(['w', 'd'], 720),
      countersteer = await sampleFor(['w', 'a'], 720),
      boostedTurn = await sampleFor(['w', 'd', 'ShiftRight'], 720);
    await page.keyboard.up('w');
    await page.keyboard.up('d');
    await page.keyboard.up('a');
    await page.keyboard.up('ShiftRight');

    const brakingStart = (await readState(page)).elapsed;
    await page.keyboard.down('s');
    const stopped = await waitFor(
      page,
      () => Math.abs(window.__raxorinneE2E?.().player?.v ?? 100) < 0.65,
      'Brake-to-stop check',
      20_000,
    );
    await page.keyboard.up('s');

    let reverse;
    if (build.name === 'candidate') {
      await page.keyboard.down('r');
      const reverseGear = await waitFor(
        page,
        () => window.__raxorinneE2E?.().player?.gear === -1,
        'Reverse selection check',
      );
      await page.keyboard.up('v');
      await page.keyboard.down('w');
      const reverseMotion = await waitFor(
        page,
        () => (window.__raxorinneE2E?.().player?.v ?? 0) < -0.5,
        'Reverse motion check',
      );
      await page.keyboard.up('w');
      reverse = {
        gear: reverseGear.player.gear,
        speed: reverseMotion.player.v,
        distance: reverseMotion.player.s,
      };
    }

    const result = {
      build: build.name,
      offline: true,
      oneSecond: {
        elapsed: oneSecond.elapsed,
        speed: oneSecond.player.v,
        distance: oneSecond.player.s,
      },
      threeSeconds: {
        elapsed: threeSeconds.elapsed,
        speed: threeSeconds.player.v,
        distance: threeSeconds.player.s,
      },
      turn: describe(turn),
      countersteer: describe(countersteer),
      boostedTurn: describe(boostedTurn),
      brakeElapsed: stopped.elapsed - brakingStart,
      stoppedSpeed: stopped.player.v,
      reverse,
      errors,
      failedRequests,
    };
    if (errors.length || failedRequests.length) throw new Error(JSON.stringify(result));
    return result;
  } finally {
    await context.close();
  }
}

try {
  browser = await chromium.launch({
    headless: true,
    ...(installedBrowser ? { executablePath: installedBrowser } : {}),
  });
  const results = [];
  for (const build of builds) {
    await captureCars(build);
    results.push(await drive(build));
  }
  await writeFile(resolve(outputDir, 'report.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser?.close();
  await Promise.all(
    servers.map((server) => new Promise((resolveClose) => server.close(resolveClose))),
  );
}
