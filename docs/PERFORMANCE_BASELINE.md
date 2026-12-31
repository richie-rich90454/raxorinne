# Performance baseline

The game uses a fixed 120 Hz simulation step and limits accumulated wall time per rendered frame. Physics caps its internal substep count at eight. Collision broad phase sorts vehicles by track distance and skips pairs whose bounding radii cannot meet; the remaining small field uses oriented-box separating-axis tests. Endless mode caps live traffic at 30 vehicles.

The renderer adjusts render scale when its rolling frame interval indicates a sustained slow or fast period. This changes rendering work, not the physics timestep.

## Production stability sample

`scripts/verify-production-stability.mjs` measured the production Pages artifact in Chromium at 1280 × 800. It ran nine 60-second sessions: every car on each of Riviera, Redrock, and Glacier, with dry and wet settings alternating across the matrix. Each session went offline after the page loaded.

The browser used an Intel Arc Pro 140T GPU through ANGLE and Direct3D 11. Each session rendered 3,599–3,600 frames. Mean frame time was about 16.67 ms and p95 was 17.1 ms. Sampled JavaScript heap ranged from 7.3 to 19.6 MiB; this is heap usage, not total browser or process memory.

All nine sessions reached 60 simulated seconds offline. Frame telemetry saw all four wheels supported throughout, with no all-wheel unload interval or heave-limit frame. There were no browser errors or failed requests. Screenshots showed each car on the generated road; several no-input runs drifted close to a curb as the road curved, so this is not a driven handling test.

## Coverage limits

This sample uses one GPU-backed browser on one machine. It does not measure CPU or GPU utilization, total process memory, a low-end integrated GPU, or a mobile device. It checks wheel support at render-frame samples rather than every physics tick. It does not replace repeated human driving or high-speed impact review. The full Playwright suite passed eight tests in about 1.1 minutes; see [gameplay verification](GAMEPLAY_VERIFICATION.md).
