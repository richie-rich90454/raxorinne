# Asset inventory

Raxorinne has no standalone image, audio, font, video, JSON, SVG, WASM, or shader files to rename. The visual and audio assets are generated in the application:

- Vehicle geometry and paint are built by `src/cars.ts`.
- Roads, landmarks, and scenery are built by `src/world.ts`.
- Shader programs, the texture atlas, and WebGL rendering are in `src/renderer.ts`.
- Engine and event audio are synthesized by `src/controls.ts`.
- The interface mark and icons are inline SVG markup in `src/ui.ts`; the favicon reuses the same mark as an embedded data URL.

No duplicate or unused external assets were found. There are no significant asset renames. The built `dist/index.html` embeds the application, CSS, and favicon; `dist/robots.txt` is the only current sidecar.
