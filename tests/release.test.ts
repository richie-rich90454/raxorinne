import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

const dist = resolve(process.cwd(), 'dist');

it('ships a self-contained branded HTML page with only permitted sidecars', () => {
  expect(readdirSync(dist).sort()).toEqual(['index.html', 'robots.txt', 'sitemap.xml']);

  const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
  const robots = readFileSync(resolve(dist, 'robots.txt'), 'utf8');
  const sitemap = readFileSync(resolve(dist, 'sitemap.xml'), 'utf8');
  const screenshot = readFileSync(resolve(process.cwd(), 'docs/assets/raxorinne-home.png'));
  const packageJson = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8'));

  expect(html).toContain('<title>Raxorinne — 3D Arcade Racing</title>');
  expect(html).toContain('name="description"');
  expect(html).toContain('rel="canonical" href="https://richie-rich90454.github.io/raxorinne/"');
  expect(html).toContain('property="og:title"');
  expect(html).toContain(
    'property="og:url" content="https://richie-rich90454.github.io/raxorinne/"',
  );
  expect(html).toContain('property="og:image"');
  expect(html).toContain('name="twitter:card" content="summary_large_image"');
  expect(robots.trim()).toBe(
    'User-agent: *\nAllow: /\nSitemap: https://richie-rich90454.github.io/raxorinne/sitemap.xml',
  );
  expect(sitemap).toContain('<loc>https://richie-rich90454.github.io/raxorinne/</loc>');
  expect(packageJson.license).toBe('AGPL-3.0-only');
  expect(packageJson.description.length).toBe(350);
  expect(packageJson.keywords).toHaveLength(20);
  expect(screenshot.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  expect(screenshot.readUInt32BE(16)).toBe(1200);
  expect(screenshot.readUInt32BE(20)).toBe(630);
  expect(screenshot.byteLength).toBeLessThan(1_000_000);
  expect(html).toContain('id="world"');
  expect(html).toContain('RAXORINNE');
  expect(html).toContain('--acid:');
  expect(html).not.toMatch(/<script\b[^>]*\bsrc=/i);
  expect(html).not.toMatch(/<link\b[^>]*\brel=["']stylesheet["']/i);
  expect(html).not.toMatch(/\bimport\s*\(/);
});
