import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const sourceDir = new URL('./src/', import.meta.url);
const scriptOrder = [
  'core',
  'physics',
  'renderer',
  'cars',
  'world',
  'race',
  'series',
  'controls',
  'ui',
  'view',
  'main',
];

function classicGameScripts() {
  return {
    name: 'raxorinne-classic-game-scripts',
    enforce: 'pre',
    transform(_code, id) {
      const cleanId = id.split('?')[0].replaceAll('\\', '/');
      if (!cleanId.endsWith('/src/main.ts')) return null;

      const code = scriptOrder
        .map((name) => readFileSync(fileURLToPath(new URL(`${name}.ts`, sourceDir)), 'utf8'))
        .join('\n\n');

      return { code, map: null };
    },
  };
}

export default defineConfig({
  plugins: [classicGameScripts(), viteSingleFile()],
  publicDir: 'public',
  build: {
    target: 'es2022',
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
  },
});
