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

const html = readFileSync(join(outputDir, 'index.html'), 'utf8');
assert.match(html, /<title>Raxorinne\b/i, 'Raxorinne title is missing');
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

console.log(`Verified ${files.join(', ')} (${Buffer.byteLength(html)} HTML bytes).`);
