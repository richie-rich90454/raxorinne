import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const root = process.cwd();
const outputDir = resolve(root, 'test-results', 'replay-export');
const html = await readFile(resolve(root, 'dist', 'index.html'));
await mkdir(outputDir, { recursive: true });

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

await new Promise((resolveListen, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolveListen);
});
const address = server.address();
if (!address || typeof address === 'string')
  throw new Error('Could not open the production test server.');

const installedBrowser =
  process.env.CHROME_PATH ||
  [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].find(existsSync);
const browser = await chromium.launch({
  headless: true,
  ...(installedBrowser ? { executablePath: installedBrowser } : {}),
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  acceptDownloads: true,
});
const page = await context.newPage();
const pageErrors = [];
const failedRequests = [];
page.on('pageerror', (error) => pageErrors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') pageErrors.push(message.text());
});
page.on('requestfailed', (request) => {
  failedRequests.push({ url: request.url(), error: request.failure()?.errorText });
});

let exportPath = '';
let report;
try {
  await page.addInitScript(() => {
    localStorage.setItem(
      'raxorinne.1.settings',
      JSON.stringify({ mode: 1, seed: 'raxorinne', ghost: false, sound: true, quality: 0 }),
    );
  });
  await page.goto(`http://127.0.0.1:${address.port}/raxorinne/?e2e=1`, { waitUntil: 'load' });
  await context.setOffline(true);

  await page.getByRole('button', { name: 'Controls' }).click();
  await page.getByRole('heading', { name: 'Realistic physics' }).waitFor();
  const assists = {
    abs: page.locator('[data-toggle="abs"]'),
    traction: page.locator('[data-toggle="traction"]'),
    stability: page.locator('[data-toggle="stability"]'),
    highSpeedSteer: page.locator('[data-toggle="highSpeedSteer"]'),
    cornerBrake: page.locator('[data-toggle="cornerBrake"]'),
    wallAssist: page.locator('[data-toggle="wallAssist"]'),
  };
  for (const [name, button] of Object.entries(assists)) {
    await button.waitFor();
    assert.equal(await button.getAttribute('aria-pressed'), 'true', `${name} starts enabled`);
  }
  await assists.abs.click();
  assert.equal(await page.locator('[data-toggle="abs"]').getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('[data-toggle="traction"]').getAttribute('aria-pressed'), 'true');
  assert.equal(
    await page.locator('[data-toggle="stability"]').getAttribute('aria-pressed'),
    'true',
  );
  await page.locator('[data-toggle="abs"]').click();
  await page.locator('[data-toggle="traction"]').click();
  assert.equal(await page.locator('[data-toggle="abs"]').getAttribute('aria-pressed'), 'true');
  assert.equal(
    await page.locator('[data-toggle="traction"]').getAttribute('aria-pressed'),
    'false',
  );
  assert.equal(
    await page.locator('[data-toggle="stability"]').getAttribute('aria-pressed'),
    'true',
  );
  await page.locator('[data-toggle="traction"]').click();
  await page.locator('[data-toggle="stability"]').click();
  assert.equal(await page.locator('[data-toggle="abs"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('[data-toggle="traction"]').getAttribute('aria-pressed'), 'true');
  assert.equal(
    await page.locator('[data-toggle="stability"]').getAttribute('aria-pressed'),
    'false',
  );
  await page.locator('[data-toggle="stability"]').click();
  for (const name of ['highSpeedSteer', 'cornerBrake', 'wallAssist']) {
    const button = page.locator(`[data-toggle="${name}"]`);
    await button.click();
    assert.equal(await button.getAttribute('aria-pressed'), 'false', `${name} can be disabled`);
    const stored = await page.evaluate((key) => {
      const settings = JSON.parse(localStorage.getItem('raxorinne.1.settings') || '{}');
      return settings[key];
    }, name);
    assert.equal(stored, false, `${name} persists when disabled`);
    await button.click();
    assert.equal(await button.getAttribute('aria-pressed'), 'true', `${name} can be re-enabled`);
  }
  const storedAssists = await page.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem('raxorinne.1.settings') || '{}');
    return {
      abs: settings.abs,
      traction: settings.traction,
      stability: settings.stability,
      highSpeedSteer: settings.highSpeedSteer,
      cornerBrake: settings.cornerBrake,
      wallAssist: settings.wallAssist,
    };
  });
  assert.deepEqual(storedAssists, {
    abs: true,
    traction: true,
    stability: true,
    highSpeedSteer: true,
    cornerBrake: true,
    wallAssist: true,
  });

  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Change event' }).click();
  const seed = page.getByRole('textbox', { name: 'Route seed' });
  assert.equal(await seed.inputValue(), 'raxorinne');
  await page.getByRole('button', { name: 'Generate a different route' }).click();
  const randomizedSeed = await seed.inputValue();
  assert.match(randomizedSeed, /^raxorinne-[a-z2-9]{6}$/);
  assert.ok(randomizedSeed.length <= 16);
  await seed.fill('raxorinne');
  await seed.press('Tab');

  await page.getByRole('button', { name: 'Start race' }).click();
  await page.waitForFunction(() => {
    const state = window.__raxorinneE2E?.();
    return state?.scene === 'drive' && state.count <= 0;
  });
  await page.keyboard.down('w');
  await page.waitForFunction(() => (window.__raxorinneE2E?.().elapsed ?? 0) >= 1.8, null, {
    timeout: 15_000,
  });
  await page.keyboard.up('w');
  await page.evaluate(() => window.__raxorinneE2E?.().finishRace());
  await page.getByRole('button', { name: 'Watch replay' }).click();
  const exportButton = page.getByRole('button', { name: 'Export video + audio' });
  await exportButton.waitFor({ state: 'visible', timeout: 5000 });
  assert.equal(await exportButton.isEnabled(), true, 'export waits for video capture preparation');

  const beforeExport = await page.evaluate(() => window.__raxorinneE2E?.());
  assert.ok(beforeExport?.replay.samples > 10, 'race produced replay samples');
  assert.ok(beforeExport?.replay.duration >= 1.8, 'replay has a useful duration');
  await page.screenshot({ path: resolve(outputDir, 'replay-view.png') });
  await exportButton.click();
  try {
    await page.waitForFunction(
      () => {
        const replay = window.__raxorinneE2E?.().replay;
        return replay?.downloadReady && !replay.exporting;
      },
      null,
      { timeout: 12_000 },
    );
  } catch (error) {
    const replayDebug = await page.evaluate(() => window.__raxorinneE2E?.());
    throw new Error(`Replay export did not finish: ${JSON.stringify(replayDebug)}`, {
      cause: error,
    });
  }

  const replayState = await page.evaluate(() => window.__raxorinneE2E?.().replay);
  assert.equal(replayState?.exportError, '');
  assert.equal(replayState?.audioTracks, 1, 'export stream has one audio track');
  assert.ok(replayState?.exportMime.includes('video/webm'), replayState?.exportMime);
  assert.ok(replayState?.downloadBytes > 10_000, 'export contains video and audio data');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download replay' }).click();
  const download = await downloadPromise;
  exportPath = resolve(outputDir, download.suggestedFilename());
  await download.saveAs(exportPath);
  const bytes = await readFile(exportPath);
  assert.ok(bytes.length > 10_000, 'download is not empty');
  assert.deepEqual(
    [...bytes.subarray(0, 4)],
    [0x1a, 0x45, 0xdf, 0xa3],
    'download is a WebM/EBML file',
  );

  let mediaProbe = null;
  const probe = spawnSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-count_packets',
      '-show_entries',
      'stream=codec_type,codec_name,nb_read_packets',
      '-of',
      'json',
      exportPath,
    ],
    { encoding: 'utf8' },
  );
  if (probe.status === 0) {
    mediaProbe = JSON.parse(probe.stdout);
    const types = mediaProbe.streams.map((stream) => stream.codec_type);
    assert.ok(types.includes('video'), `ffprobe streams: ${JSON.stringify(types)}`);
    assert.ok(types.includes('audio'), `ffprobe streams: ${JSON.stringify(types)}`);
    const audio = mediaProbe.streams.find((stream) => stream.codec_type === 'audio');
    assert.ok(Number(audio?.nb_read_packets) > 0, 'export contains encoded audio packets');
  }
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(failedRequests, []);

  await context.close();
  report = {
    offline: true,
    controls:
      'ABS, traction control, stability control, and steering assists toggle independently and persist',
    defaultSeed: 'raxorinne',
    randomizedSeed,
    replayDurationSeconds: beforeExport.replay.duration,
    replaySamples: beforeExport.replay.samples,
    exportMime: replayState.exportMime,
    audioTracks: replayState.audioTracks,
    exportBytes: bytes.length,
    mediaProbe,
    exportedReplay: exportPath,
    pageErrors,
    failedRequests,
  };
  await writeFile(resolve(outputDir, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await context.close().catch(() => {});
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
