# Architecture map

Raxorinne remains a TypeScript game built by Vite. `vite.config.mjs` joins the existing script modules in dependency order, and the single-file plugin embeds the application into `dist/index.html`.

```mermaid
flowchart TD
  Input[Keyboard, touch, gamepad] --> Main[Fixed-step loop]
  Main --> Race[Race and event state]
  Race --> Physics[Four-wheel vehicle dynamics]
  Race --> AI[Opponent controls]
  AI --> Physics
  Physics --> Tires[Wheel and tire forces]
  Physics --> Contacts[Vehicle and barrier contacts]
  Contacts --> Damage[Damage and recovery state]
  Race --> Replay[Replay and ghost records]
  State[Vehicle and road state] --> View[Camera, HUD, effects]
  View --> Renderer[Custom WebGL 2 renderer]
  World[Procedural road and scenery] --> Renderer
  World --> Physics
  UI[Menus, garage, settings] --> Input
  Build[Vite single-file build] --> Renderer
```

## Runtime responsibilities

- `src/core.ts` owns math helpers, car presets, settings, persistence, road frames, and surface queries.
- `src/physics.ts` owns wheel force calculations, suspension response, body integration, contact impulses, barrier response, and collision damage application.
- `src/race.ts` owns event state, player and opponent controls, drafting, scoring, contact orchestration, and recovery.
- `src/cars.ts` builds car geometry and poses wheels and body from the physical state.
- `src/world.ts` builds procedural roads and scenery. Road materials use the same track profile queried by physics.
- `src/controls.ts` maps input and synthesizes audio. `src/ui.ts` owns menus and tuning. `src/view.ts` interpolates presentation and draws HUD effects.
- `src/series.ts` owns cup progression and replay sampling.
- `src/main.ts` accumulates elapsed time and calls `Race.tick` at 120 Hz. Rendering interpolates between prior and current states.

## Data flow

Input and assistance settings become control values. The race applies gear changes and per-car setup, then steps the player and each opponent through `stepVehiclePhysics`. Vehicle contacts and track barriers resolve after those updates. Contact events can update damage and race feedback. Rendering reads the resulting state and does not write back to the simulation.

## Build and data boundaries

There are no runtime CDN requests. The build emits one self-contained HTML file and the two crawler sidecars. Existing `switchtide.1.*` settings migrate to the Raxorinne namespace when read. The release checks verify the artifact shape and embedded application.
