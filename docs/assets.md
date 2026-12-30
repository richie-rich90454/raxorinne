# Asset inventory

The game's runtime art and audio are generated in the application; it has no external textures, sounds, fonts, models, videos, JSON, WASM, or shader files to rename. The repository's `docs/assets/raxorinne-home.png` is an actual 1200 × 630 capture of the production build, used in the README and social metadata.

- Vehicle geometry and paint are built by `src/cars.ts`.
- Roads, landmarks, and scenery are built by `src/world.ts`.
- Shader programs, the texture atlas, and WebGL rendering are in `src/renderer.ts`.
- Engine and event audio are synthesized by `src/controls.ts`.
- The interface mark and icons are inline SVG markup in `src/ui.ts`; the favicon reuses the same mark as an embedded data URL.

No duplicate or unused runtime assets were found. There are no significant source-asset renames. The built `dist/index.html` embeds the application, CSS, and favicon. The `robots.txt` and `sitemap.xml` sidecars identify the GitHub Pages URL for crawlers.
