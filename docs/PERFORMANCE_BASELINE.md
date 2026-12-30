# Performance baseline

The authoritative game loop uses a 120 Hz fixed step and caps accumulated wall-clock time per rendered frame. Physics caps its internal substep count at eight. Collision broad phase sorts vehicles by track distance and skips pairs whose bounding radii cannot meet; the remaining small field uses oriented-box separating-axis tests. Endless mode caps live traffic at 30 vehicles.

The renderer adjusts render scale when its rolling frame interval indicates a sustained slow or fast period. This is a rendering adaptation; the physics timestep stays at 120 Hz.

## Local software-rendering sample

I measured the production Pages build in headless Playwright Chromium on Windows with an Intel Core Ultra 7 255H. WebGL 2 reported SwiftShader, so this run used software rendering rather than the GPU. At 1280 × 800 in Endless with heavy traffic, the Balanced preset produced 34 frames in five seconds: 154.54 ms mean frame time and 166.80 ms at the 95th percentile. Chromium reported 5.377 seconds of renderer task time over that sample and 31.6 MiB of JavaScript heap.

With the Performance preset, the same heavy traffic run averaged 109.05 ms per frame, with a 116.70 ms 95th percentile. A solo Time Trial averaged 98.07 ms, with a 100.10 ms 95th percentile. These figures show that the available software renderer is too slow for smooth play. They do not predict performance on a GPU-backed browser.

This measurement covers one machine and one software rendering path. It does not include total process memory, GPU utilization, or an extended session. Release acceptance still needs a GPU-backed desktop and a low-end laptop, with CPU, memory, and frame pacing measured under heavy traffic.
