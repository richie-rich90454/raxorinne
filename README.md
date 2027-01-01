# Raxorinne

[![CI](https://github.com/richie-rich90454/raxorinne/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/richie-rich90454/raxorinne/actions/workflows/ci.yml)
[![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-blue.svg)](LICENSE)

**A self-contained 3D arcade racing game for the browser.** Race procedural courses in Sprint, Time Trial, Drift, and Endless modes, with keyboard, touch, or gamepad controls.

**[Play Raxorinne in your browser](https://richie-rich90454.github.io/raxorinne/)** · [Report a bug](https://github.com/richie-rich90454/raxorinne/issues/new?template=bug_report.yml) · [Contribute](CONTRIBUTING.md)

![Raxorinne home screen over Azure Coast, with a yellow race car.](docs/assets/raxorinne-home.png)

## The game

- **Sprint:** race seven rivals at Club, Sport, or Pro difficulty. Take on a three-stage cup across all three regions.
- **Time Trial:** save a local best and race its route with a replay ghost.
- **Drift:** link slides into a combo, then straighten to bank points.
- **Endless:** weave through traffic while the road and scenery stream ahead.
- Tune three cars, choose from three course regions, and adjust seeded road settings, lighting, rain, and handling.
- Drive with four-wheel tire and suspension response, an integrated reverse gear, configurable assistance, and recoverable impact damage. Switch ABS, traction control, stability control, high-speed steering assist, corner braking assist, wall guard assist, and cornering assist independently. Opponents use the same vehicle and collision simulation as the player.
- Visit the garage, change paint and controls, use manual transmission, switch cameras, and capture photo-mode shots.
- Replay races with four camera views and adjustable playback speed, then export a downloadable video with synthesized game audio. The route seed starts at `raxorinne`; randomized seeds keep that prefix.

## Controls

| Action                     | Keyboard       | Standard gamepad    |
| -------------------------- | -------------- | ------------------- |
| Accelerate / brake         | W / S or ↑ / ↓ | RT / LT             |
| Steer                      | A / D or ← / → | Left stick or D-pad |
| Boost                      | Shift          | A                   |
| Handbrake                  | Space          | B                   |
| Reverse / back down        | R              | D-pad up            |
| Change camera              | C              | Y                   |
| Rear view                  | Hold B         | Hold X              |
| Recover                    | T              | View                |
| Manual upshift / downshift | E / Q          | RB / LB             |
| Pause                      | Escape or P    | Start               |

Drag on the road to steer with a mouse. Touch controls appear during a race on touch devices and can also be enabled in **Controls**. Drag in the garage or photo mode to orbit the camera. Audio and gamepad access may require a page interaction, depending on the browser.

## Run locally

Requirements: Node.js 24 or newer and pnpm 12.31.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Vite. The renderer requires WebGL 2. Controls, audio, and vibration availability depend on the browser and device.

## Build and verify

```sh
pnpm build
pnpm verify:dist
pnpm check
pnpm test:browser
pnpm test:replay
pnpm test:driving
```

`pnpm build` produces a self-contained `dist/index.html` plus `robots.txt` and `sitemap.xml`. The page embeds the application code, CSS, and favicon, with no runtime CDN or server dependency. `pnpm run build:pages` builds the same artifact with the `/raxorinne/` path used by GitHub Pages. Pushes to `main` deploy after the full CI and browser checks pass.

Useful individual checks:

```sh
pnpm typecheck       # strict TypeScript check
pnpm lint            # ESLint
pnpm format:check    # Prettier verification
pnpm test:unit       # simulation regression suite
pnpm test:integration # release artifact and metadata checks
pnpm test:browser    # Playwright smoke tests against the production build
pnpm test:replay     # offline assists, seed, and audio replay export check
pnpm test:driving    # production acceleration, braking, tire contact, handling, and reverse check
```

Install Playwright's Chromium once with `pnpm exec playwright install chromium` before running the browser suite locally.

## Project structure

| File              | Responsibility                                                        |
| ----------------- | --------------------------------------------------------------------- |
| `src/core.ts`     | Vector math, presets, settings, storage migration, and road profiles  |
| `src/renderer.ts` | WebGL 2 renderer, shaders, meshes, atlas, and shadows                 |
| `src/cars.ts`     | Procedural vehicle geometry, paint, and car poses                     |
| `src/world.ts`    | Procedural roads, landmarks, and streamed scenery                     |
| `src/race.ts`     | Fixed-step driving simulation, opponents, traffic, drift, and records |
| `src/physics.ts`  | Wheel forces, suspension, body integration, contact, and damage       |
| `src/series.ts`   | Cup standings, replay sampling, and downloadable audio/video exports  |
| `src/controls.ts` | Keyboard, pointer, gamepad, touch, and Web Audio                      |
| `src/ui.ts`       | Menus, garage, settings, and race flow                                |
| `src/view.ts`     | Cameras, effects, minimap, and race HUD                               |
| `src/main.ts`     | Initialization, frame loop, and error display                         |
| `src/style.css`   | Responsive layout and interface styling                               |
| `src/types.d.ts`  | Shared simulation, input, and persistence types                       |

The source files keep the simulation, renderer, and UI in their existing shared-state order. Vite combines the TypeScript scripts at the original build seam before compiling and inlining the page. Roads, vehicles, scenery, icons, and audio are generated by the game; there are no external runtime art or audio files. See the [asset inventory](docs/assets.md).

Settings and records are stored in the browser. Existing values in the `switchtide.1.*` storage namespace are copied to Raxorinne's namespace when read, preserving local data from the project's previous name.

## Engineering notes

The [physics foundations](docs/PHYSICS_FOUNDATIONS.md), [tire model](docs/TIRE_MODEL.md), [collision model](docs/COLLISION_MODEL.md), and [AI behavior](docs/AI_BEHAVIOR.md) describe the current simulation and its limits. The [gameplay session report](docs/GAMEPLAY_SESSION_REPORT.md) separates automated checks from human play.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and change guidelines. Please report security issues privately through [GitHub Security Advisories](https://github.com/richie-rich90454/raxorinne/security/advisories/new); do not post exploit details in a public issue.

## License

Raxorinne is licensed under the **GNU Affero General Public License v3.0 only**. See [LICENSE](LICENSE).
