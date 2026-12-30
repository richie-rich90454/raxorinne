import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const outputDir = join(process.cwd(), 'dist');
const files = readdirSync(outputDir).sort();
const allowed = new Set(['index.html', 'robots.txt', 'sitemap.xml']);
const unexpected = files.filter(
  (file) => !allowed.has(file) || !statSync(join(outputDir, file)).isFile(),
);

assert.deepEqual(unexpected, [], `Unexpected files in dist: ${unexpected.join(', ')}`);
assert.ok(files.includes('index.html'), 'dist/index.html is missing');
assert.ok(files.includes('robots.txt'), 'dist/robots.txt is missing');
assert.ok(files.includes('sitemap.xml'), 'dist/sitemap.xml is missing');

const html = readFileSync(join(outputDir, 'index.html'), 'utf8');
const robots = readFileSync(join(outputDir, 'robots.txt'), 'utf8');
const sitemap = readFileSync(join(outputDir, 'sitemap.xml'), 'utf8');
assert.match(html, /<title>Raxorinne\b/i, 'Raxorinne title is missing');
assert.match(
  html,
  /<link\s+rel="canonical"\s+href="https:\/\/richie-rich90454\.github\.io\/raxorinne\/"\s*\/>/i,
  'Canonical URL is missing',
);
assert.match(
  html,
  /<meta\s+property="og:url"\s+content="https:\/\/richie-rich90454\.github\.io\/raxorinne\/"\s*\/>/i,
  'Open Graph URL is missing',
);
assert.match(html, /<style[\s>]/i, 'Inline CSS is missing');
assert.match(html, /<script(?:\s[^>]*)?>[\s\S]*?<\/script>/i, 'Inline JavaScript is missing');
assert.doesNotMatch(html, /<script\b[^>]*\bsrc=/i, 'External JavaScript remains');
assert.doesNotMatch(html, /<link\b[^>]*\brel=["']stylesheet["']/i, 'External CSS remains');
assert.doesNotMatch(html, /\bimport\s*\(/, 'Dynamic imports remain');
assert.doesNotMatch(
  html,
  /(?:src|href)=["']\/(?:src|assets)\//i,
  'An app asset path escaped the HTML',
);
assert.match(
  robots,
  /^User-agent: \*\r?\nAllow: \/\r?\nSitemap: https:\/\/richie-rich90454\.github\.io\/raxorinne\/sitemap\.xml\r?\n?$/,
  'robots.txt is missing its sitemap',
);
assert.match(
  sitemap,
  /<loc>https:\/\/richie-rich90454\.github\.io\/raxorinne\/<\/loc>/,
  'Sitemap URL is missing',
);

console.log(`Verified ${files.join(', ')} (${Buffer.byteLength(html)} HTML bytes).`);
