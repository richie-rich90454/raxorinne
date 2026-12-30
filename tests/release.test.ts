import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

const dist = resolve(process.cwd(), 'dist');

it('ships a self-contained branded HTML page with only permitted sidecars', () => {
  expect(readdirSync(dist).sort()).toEqual(['index.html', 'robots.txt']);

  const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
  const robots = readFileSync(resolve(dist, 'robots.txt'), 'utf8');

  expect(html).toContain('<title>Raxorinne — 3D Arcade Racing</title>');
  expect(html).toContain('name="description"');
  expect(html).toContain('property="og:title"');
  expect(html).toContain('id="world"');
  expect(html).toContain('RAXORINNE');
  expect(html).toContain('--acid:');
  expect(html).not.toMatch(/<script\b[^>]*\bsrc=/i);
  expect(html).not.toMatch(/<link\b[^>]*\brel=["']stylesheet["']/i);
  expect(html).not.toMatch(/\bimport\s*\(/);
  expect(robots.trim()).toBe('User-agent: *\nAllow: /');
});
