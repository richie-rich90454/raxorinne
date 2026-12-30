# Raxorinne

Raxorinne is a self-contained 3D arcade racer for the browser. It builds procedural roads and scenery in a custom WebGL 2 renderer, with four event modes, gamepad and touch controls, and synthesized engine audio.

![Raxorinne home screen over Azure Coast, with a yellow race car.](docs/assets/raxorinne-home.png)

## Play

The project does not have a hosted game link yet. Build the standalone page locally:

```sh
pnpm install --frozen-lockfile
pnpm build
```

Open `dist/index.html` in a browser with WebGL 2 enabled. It has no runtime CDN or server dependency. The build also writes `dist/robots.txt` for deployments that serve the directory.

Gameplay screenshots are not included yet. Add captures from the production build here when a browser capture is available.

## First race

Choose **Start race** and accelerate through the countdown. Draft behind a rival to recharge boost. Cross a gate on its cyan side for a short surge or on its lime side to refill the boost tank. On a straight, spend the stored charge. For a drift, turn in, use the handbrake, then straighten to bank the combo. A collision breaks it.

| Action                     | Keyboard       | Standard gamepad    |
| -------------------------- | -------------- | ------------------- |
| Accelerate / brake         | W / S or ↑ / ↓ | RT / LT             |
| Steer                      | A / D or ← / → | Left stick or D-pad |
| Boost                      | Shift          | A                   |
| Handbrake                  | Space          | B                   |
| Change camera              | C              | Y                   |
| Rear view                  | Hold B         | Hold X              |
| Recover                    | R              | View                |
| Manual upshift / downshift | E / Q          | RB / LB             |
| Pause                      | Escape or P    | Start               |

Drag across the road to steer with a mouse. Touch controls appear during a race on touch devices and can also be enabled in **Controls**. The garage and photo mode support drag-to-orbit. Audio and gamepad access may require a page interaction, depending on the browser.

## Events and features

- **Sprint:** race seven rivals at Club, Sport, or Pro difficulty. A three-stage cup scores each finish across all three regions.
- **Time trial:** save a local best and replay its route with a ghost.
- **Drift:** link slides to build a combo and bank points when you straighten out.
- **Endless:** pass traffic on an open road that streams new scenery and road ahead.
- Three cars, three course regions, seeded road settings, lighting, rain, and adjustable handling.
- Garage and paint options, rebinding, manual transmission, audio controls, camera options, and photo mode.
- Replays with four camera views and adjustable playback speed.
- Settings and records stored in the browser. Existing settings and records in the `switchtide.1.*` namespace are copied to the Raxorinne namespace when read.

## Development

Requirements: Node.js 24 or newer and pnpm 12.31.0. The game uses browser APIs including WebGL 2; gamepad, vibration, audio, and touch support depend on the device and browser.

```sh
pnpm install
pnpm dev
```

Useful commands:

```sh
pnpm typecheck       # strict TypeScript check
pnpm lint            # ESLint
pnpm format:check    # Prettier verification
pnpm test:unit       # simulation regression suite
pnpm test            # simulation, build, and release artifact checks
pnpm test:browser    # Playwright smoke tests against the production build
pnpm check           # all local checks except browser tests
```

To run browser tests, install Playwright's Chromium once with `pnpm exec playwright install chromium`, then run `pnpm test:browser`. The browser suite uses the built production artifact through Vite preview.

## Build and architecture

`pnpm build` creates a self-contained `dist/index.html` plus the permitted `dist/robots.txt`. `pnpm verify:dist` checks that no application script, stylesheet, dynamic import, or other unexpected output file remains external.

The source remains a set of classic scripts so the simulation, renderer, and UI keep their existing shared-state model and initialization order. Vite concatenates those TypeScript files at the original build seam before compiling and inlining the page.

| File              | Responsibility                                                        |
| ----------------- | --------------------------------------------------------------------- |
| `src/core.ts`     | Vector math, presets, settings, storage migration, and road profiles  |
| `src/renderer.ts` | WebGL 2 renderer, shaders, meshes, atlas, and shadows                 |
| `src/cars.ts`     | Procedural vehicle geometry, paint, and car poses                     |
| `src/world.ts`    | Procedural roads, landmarks, and streamed scenery                     |
| `src/race.ts`     | Fixed-step driving simulation, opponents, traffic, drift, and records |
| `src/series.ts`   | Cup standings and replay sampling                                     |
| `src/controls.ts` | Keyboard, pointer, gamepad, touch, and Web Audio                      |
| `src/ui.ts`       | Menus, garage, settings, and race flow                                |
| `src/view.ts`     | Cameras, effects, minimap, and race HUD                               |
| `src/main.ts`     | Initialization, frame loop, and error display                         |
| `src/style.css`   | Responsive layout and interface styling                               |
| `src/types.d.ts`  | Shared simulation, input, and persistence types                       |

The renderer, cars, road, scenery, icons, and audio are generated by the game. There are no external art or audio assets; see the [asset inventory](docs/assets.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and change guidelines. Report security issues privately through [GitHub Security Advisories](https://github.com/richie-rich90454/raxorinne/security/advisories/new); do not post exploit details in a public issue.

## License

This repository currently has no license file. Ask the relevant rights holder before reusing or redistributing the game or its source.

## Distribution

There is no live game URL yet. The single-file build is ready to host on a static site. Canonical metadata and a sitemap need the production URL; the [production home-screen capture](docs/assets/raxorinne-home.png) already supplies the social preview. See the [release checklist](docs/release-checklist.md) for hosting steps.
