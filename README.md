# Switchtide

Switchtide is a single-player 3D arcade racer. Open the included **index.html** in a current desktop browser with WebGL 2 enabled. You can also serve the folder from a static web host. The game makes no network requests. The renderer, vehicle models, procedural scenery, effects and engine audio are all generated locally.

## First race

Select **Start race** and hold W during the countdown. Slip in behind another car to gain charge. A clean close pass adds another 14%. Aim for the cyan side of a gate to get a two-second surge or the lime side to refill the tank. Spend stored boost on a straight. For a drift, turn in, tap or hold the handbrake, then ease off to straighten the car and bank your points. Contact breaks the combo.

| Action | Keyboard | Standard gamepad |
|---|---|---|
| Accelerate and brake | W / S or up / down | RT / LT |
| Steer | A / D or left / right | Left stick or D-pad |
| Boost | Shift | A |
| Handbrake | Space | B |
| Camera | C | Y |
| Rear view | Hold B | Hold X |
| Recover | R | View |
| Manual upshift and downshift | E / Q | RB / LB |
| Pause | Escape or P | Start |

Drag horizontally on the road to steer with the mouse. Touch devices show pedals and steering buttons during a race. Touch controls can be forced on from **Controls**. Use landscape for more room. Drag the car in the garage or photo mode to orbit it. Some browsers require interaction with the page to enable audio or gamepad access. Controller vibration depends on the browser and hardware.

## Events

- **Sprint** pits you against seven opponents on Club, Sport or Pro difficulty. Enable **Three-stage cup** for a series through all three regions. Each finish earns 15, 12, 10, 8, 6, 4, 2 or 1 points. The final race breaks a tie. Leaving the series ends that cup.
- **Time trial** records your best time and retains a ghost of the latest route on which you set a personal best. Repeat that event with the same road and conditions to see the ghost.
- **Drift** rewards speed, slip angle and linked slides. Straightening up banks the combo after a short delay.
- **Endless** creates more road and traffic as you drive. With location cycling on, every second tunnel takes you into a different landscape. Select **Pause → End run & save** to finish and save the distance.

Use **Change event** to choose a location, seed, corner profile, elevation, mirror setting, lighting and rain. Reusing the road settings reproduces the route. The die generates a fresh seed. Race distances are measured along the game's course coordinate. Handling is arcade-style with automatic forward alignment and adjustable corner assistance.

Use **Garage** for car selection, paint, livery, rear wing, final drive, downforce and brake force. **Controls** includes rebinding, steering response, manual transmission, stick response, vibration and auto acceleration. **Settings** contains audio, units, camera, shake and render quality. Performance mode disables real-time shadows. Preferences and records use local browser storage. Storage limits and private browsing may prevent persistence.

Finished distance events offer **Watch replay**. The four views are orbit, front, aerial and chase. Drag the timeline to scrub and use the rate button for half, normal or double speed. During a race, pause to open photo mode. Replays are kept in memory until the next race.

## Source and testing

Node.js 20 or later is sufficient for building and simulation tests. No package install is required.

```sh
node build.cjs
node tests/run.cjs
```

The build inserts the CSS and scripts into the page and writes **dist/index.html**. The copy at the top of the distribution is ready to play.

| File | Purpose |
|---|---|
| src/core.js | Vector math, course profiles, seeded road functions and preferences |
| src/renderer.js | WebGL 2 renderer, materials, shader programs, atlas and shadow map |
| src/cars.js | Vehicle bodywork, running gear, lighting and paint |
| src/world.js | Road strips, tunnels, landmarks and streamed scenery |
| src/race.js | Fixed 120 Hz simulation, opponents, traffic, drift scoring and records |
| src/series.js | Cup standings and interpolated replay cameras |
| src/controls.js | Keyboard, pointer, gamepad, touch and Web Audio |
| src/ui.js | Menus, garage, settings and event flow |
| src/view.js | Race cameras, effects, track map and instruments |
| src/main.js | Frame loop and adaptive rendering |
| src/page.html, src/style.css | Standalone page and responsive interface |
| tests/run.cjs | Simulation and regression tests |
