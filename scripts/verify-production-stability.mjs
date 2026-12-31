import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const root = process.cwd();
const outputDir = resolve(root, 'test-results', 'production-stability');
const outputFile = resolve(outputDir, 'report.json');
const html = await readFile(resolve(root, 'dist', 'index.html'));
const scenarios = [
  { car: 0, course: 0, rain: false },
  { car: 0, course: 1, rain: true },
  { car: 0, course: 2, rain: false },
  { car: 1, course: 0, rain: true },
  { car: 1, course: 1, rain: false },
  { car: 1, course: 2, rain: true },
  { car: 2, course: 0, rain: false },
  { car: 2, course: 1, rain: true },
  { car: 2, course: 2, rain: false },
];
const server = createServer((request, response) => {
  const pathname = new URL(request.url || '/', 'http://127.0.0.1').pathname;
  if (pathname === '/' || pathname === '/raxorinne/' || pathname === '/raxorinne/index.html') {
    response.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
    });
    response.end(html);
    return;
  }
  response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  response.end('Not found');
});

await mkdir(outputDir, { recursive: true });
await new Promise((resolveListen, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolveListen);
});

const address = server.address();
if (!address || typeof address === 'string')
  throw new Error('Stability test server failed to start.');
const installedBrowser =
  process.env.CHROME_PATH ||
  [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].find(existsSync);
const results = [];
const durationSeconds = Number(process.env.RAXORINNE_STABILITY_SECONDS || 60);
const requestedStart = Number(process.env.RAXORINNE_STABILITY_START || 0);
if (!Number.isFinite(durationSeconds) || durationSeconds <= 0)
  throw new RangeError('RAXORINNE_STABILITY_SECONDS must be a positive number.');
if (!Number.isFinite(requestedStart) || requestedStart < 0)
  throw new RangeError('RAXORINNE_STABILITY_START must be a non-negative number.');
const startIndex = Math.trunc(requestedStart);
if (startIndex >= scenarios.length)
  throw new RangeError(`RAXORINNE_STABILITY_START must be less than ${scenarios.length}.`);
let browser;

try {
  browser = await chromium.launch({
    headless: true,
    ...(installedBrowser ? { executablePath: installedBrowser } : {}),
  });
  for (const [index, scenario] of scenarios.entries()) {
    if (index < startIndex) continue;
    const label = `car-${scenario.car}-course-${scenario.course}-${scenario.rain ? 'wet' : 'dry'}`;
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
    await page.addInitScript(
      (settings) => {
        localStorage.setItem('raxorinne.1.settings', JSON.stringify(settings));
        const frameDeltas = [];
        const monitor = {
          frameDeltas,
          started: 0,
          longestAllWheelsUnloaded: 0,
          allWheelsUnloaded: 0,
          wheelUnsupportedFor: [0, 0, 0, 0],
          wheelLongestUnsupported: [0, 0, 0, 0],
          wheelUnsupportedTotal: [0, 0, 0, 0],
          heaveLimitFrames: 0,
        };
        Object.defineProperty(window, '__qaMonitor', { value: monitor });
        const requestAnimationFrame = window.requestAnimationFrame.bind(window);
        let previous = 0;
        window.requestAnimationFrame = (callback) =>
          requestAnimationFrame((time) => {
            if (monitor.started) {
              const dt = previous ? (time - previous) / 1000 : 0;
              if (dt > 0) {
                frameDeltas.push(dt * 1000);
                const state = window.__raxorinneE2E?.();
                const player = state?.player;
                if (player?.wheels?.length === 4) {
                  const allUnloaded = player.wheels.every(
                    (wheel) => !wheel.contact || wheel.normalLoad <= 1,
                  );
                  monitor.allWheelsUnloaded = allUnloaded ? monitor.allWheelsUnloaded + dt : 0;
                  monitor.longestAllWheelsUnloaded = Math.max(
                    monitor.longestAllWheelsUnloaded,
                    monitor.allWheelsUnloaded,
                  );
                  player.wheels.forEach((wheel, index) => {
                    if (!wheel.contact || wheel.normalLoad <= 1) {
                      monitor.wheelUnsupportedTotal[index] += dt;
                      monitor.wheelUnsupportedFor[index] += dt;
                      monitor.wheelLongestUnsupported[index] = Math.max(
                        monitor.wheelLongestUnsupported[index],
                        monitor.wheelUnsupportedFor[index],
                      );
                    } else monitor.wheelUnsupportedFor[index] = 0;
                  });
                  if (Math.abs(player.heave) >= 0.159) monitor.heaveLimitFrames++;
                }
              }
            }
            previous = time;
            callback(time);
          });
        monitor.begin = () => {
          monitor.started = 1;
          previous = 0;
        };
      },
      {
        mode: 1,
        car: scenario.car,
        course: scenario.course,
        rain: scenario.rain,
        ghost: false,
        quality: 0,
        seed: `stability-${scenario.car}-${scenario.course}-${Number(scenario.rain)}`,
        abs: true,
        traction: true,
        stability: true,
      },
    );

    try {
      await page.goto(`http://127.0.0.1:${address.port}/raxorinne/?e2e=1`, { waitUntil: 'load' });
      await page.getByRole('button', { name: /start race/i }).click();
      await context.setOffline(true);
      await page.waitForFunction(() => {
        const state = window.__raxorinneE2E?.();
        return state?.scene === 'drive' && state.count <= 0;
      });
      await page.evaluate(() => window.__qaMonitor.begin());
      await page.waitForFunction(
        (duration) => (window.__raxorinneE2E?.().elapsed ?? 0) >= duration,
        durationSeconds,
        { timeout: Math.max(180_000, durationSeconds * 4000) },
      );

      const state = await page.evaluate(() => {
        const game = window.__raxorinneE2E?.();
        const monitor = window.__qaMonitor;
        const sorted = [...monitor.frameDeltas].sort((a, b) => a - b);
        const percentile = (fraction) =>
          sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))] ?? 0;
        const canvas = document.querySelector('canvas');
        const gl = canvas?.getContext('webgl2');
        const info = gl?.getExtension('WEBGL_debug_renderer_info');
        return {
          game,
          frames: sorted.length,
          meanFrameMs: sorted.length
            ? sorted.reduce((sum, value) => sum + value, 0) / sorted.length
            : 0,
          p95FrameMs: percentile(0.95),
          longestAllWheelsUnloaded: monitor.longestAllWheelsUnloaded,
          wheelLongestUnsupported: monitor.wheelLongestUnsupported,
          wheelUnsupportedSeconds: monitor.wheelUnsupportedTotal,
          heaveLimitFrames: monitor.heaveLimitFrames,
          heapBytes: performance.memory?.usedJSHeapSize ?? null,
          renderer: info
            ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
            : (gl?.getParameter(gl.RENDERER) ?? null),
          userAgent: navigator.userAgent,
        };
      });
      const result = { label, scenario, offline: true, ...state, errors, failedRequests };
      assert.equal(result.game?.scene, 'drive', `${label}: race left the driving scene`);
      assert.ok(
        (result.game?.elapsed ?? 0) >= durationSeconds,
        `${label}: simulation ended before ${durationSeconds} seconds`,
      );
      assert.ok(result.game?.player, `${label}: player state is unavailable`);
      assert.ok(result.frames > 0, `${label}: browser frame monitor collected no samples`);
      assert.ok(
        result.longestAllWheelsUnloaded <= 0.12,
        `${label}: all wheels lost support for ${result.longestAllWheelsUnloaded} seconds`,
      );
      assert.ok(
        result.wheelLongestUnsupported.every((seconds) => seconds <= 0.12),
        `${label}: a wheel lost support too long (${result.wheelLongestUnsupported.join(', ')})`,
      );
      assert.deepEqual(result.errors, [], `${label}: browser reported runtime errors`);
      assert.deepEqual(result.failedRequests, [], `${label}: production page made failed requests`);
      results.push(result);
      await writeFile(outputFile, JSON.stringify(results, null, 2));
      await page.screenshot({ path: resolve(outputDir, `${label}.png`) });
      console.log(
        JSON.stringify({
          label,
          elapsed: state.game.elapsed,
          speed: state.game.player.v,
          frames: state.frames,
          meanFrameMs: Number(state.meanFrameMs.toFixed(2)),
          p95FrameMs: Number(state.p95FrameMs.toFixed(2)),
          longestAllWheelsUnloaded: Number(state.longestAllWheelsUnloaded.toFixed(3)),
          errors,
          failedRequests: failedRequests.length,
        }),
      );
    } finally {
      await context.close();
    }
  }

  assert.equal(results.length, scenarios.length - startIndex, 'Not every stability case ran.');
  await writeFile(outputFile, JSON.stringify(results, null, 2));
} finally {
  if (browser) await browser.close();
  server.closeAllConnections();
  await new Promise((resolveClose) => server.close(resolveClose));
}
