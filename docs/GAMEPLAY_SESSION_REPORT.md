# Gameplay session report

## Production mode sweep

The production single-file build ran in Chromium through Sprint, Time Trial, Drift, and Endless. Automated input started each event and advanced it beyond the opening seconds. Dedicated Sprint tests separately exercised keyboard throttle, braking, reverse, recovery, and gamepad throttle, braking, analog steering, reverse, and recovery. The mode loop itself checked startup and forward progress; it did not exercise camera changes or pause/resume in every mode. No browser page errors or failed requests were recorded. A moderate gamepad handbrake slide with countersteer and braking returned near the starting line at about 28.7 m/s without an impact. These were scripted sessions, not a human handling review.

## Driving feel regression

`pnpm test:driving` drove the production build through acceleration, braking, a full steering input and countersteer, a stop, R reverse, and T recovery. All four wheels were in contact in every sampled phase. Pitch ranged from −0.035 to 0.040 rad and body roll stayed within the 0.06 rad clamp. Peak yaw rate reached the 1 rad/s safety limit; peak sideslip angle was 0.101 rad in the steering phases. The car slowed from 22.73 m/s to below 0.65 m/s in 1.58 seconds, R selected reverse in 14 ms, and throttle reached −4.73 m/s after 0.65 seconds. The hard countersteer brought the car close to the road edge; T returned it to the road. This sequence checks response and recoverability, not comfort or fun for a human driver.

## Comparison with the main-branch build

An earlier candidate snapshot ran side by side with the pre-overhaul production HTML in Chromium at 1280 × 800 using the same saved settings, route seed, and scripted controls. Those numbers predate the current steering and barrier retune and should not be read as a measurement of this build. The current production driving check above is the authoritative handling snapshot; it does not establish that a human will find the handling enjoyable.

## Stability and offline matrix

The production stability matrix ran nine offline sessions, one for each car/course pairing, with dry and wet weather represented. Each session advanced 60 simulated seconds. The browser rendered 3,599–3,600 frames per run, with mean frame time near 16.67 ms and p95 at 17.1 ms. Every wheel remained supported at every recorded frame; no all-wheel unload or heave-limit frame occurred. No browser errors or failed requests were recorded. These screenshots show the cars and track, but the no-input runs do not establish driven cornering quality.

The deterministic simulation suite passes 33 checks. Its six-case boost stress test combines steering with boost, braking, and drift input across all three cars on dry and wet surfaces with stability and traction assists disabled. The test keeps yaw and sideslip inside the safety limits. Additional regressions cover subtle bounded body roll and pitch under alternating hard inputs, steering response across speeds and against road curvature, high-speed steering, corner braking and wall guard assists with option validation, and a barrier scrape that preserves along-wall speed and aligns the car without spinning. Contact tests cover both directions of the player/NPC PIT interaction: player contact produces much greater rival rotation, while NPC contact produces under five percent of the rival's yaw and lateral response on the player. An additional regression confirms AI-to-AI impact telemetry is counted while damage feedback is on cooldown. Nine 60-second simulations cover all cars and courses. The 450-second Endless scenario passed more than 20 cars, travelled more than 10 km, stayed within the traffic limit, and needed no more than two direct resets. Time Trial completed without recovery.

## Sprint rivals and results

Three fixed 30-second Sprint seeds recorded no AI-to-AI contacts, a speed spread above 2.5 m/s, and eight distinct finishing places. The production browser race also recorded no AI-to-AI contacts and showed all eight drivers, speeds, and places on the results screen. The rivals use the shared vehicle physics and spaced lanes. These samples do not prove mistake-free AI or verify side-by-side passes and contact recovery in a full human-driven race.

## Offline replay export

Browser coverage verified the default route seed `raxorinne` and a randomized seed with the same prefix. ABS, traction control, stability control, high-speed steering, corner braking, and wall guard controls toggled independently and persisted. A fake gamepad exercised throttle, brake, reverse, analog steering, and recovery.

The production replay check completed offline and downloaded a 482,998-byte WebM with VP9 video and Opus audio. The media probe found 39 video packets and 30 audio packets. The page reported no errors or failed requests.

## Visual review

I inspected the production stability screenshot and Sprint standings screen. The selected car and road remain visible in those frames. Nine stability captures were saved, but this audit did not inspect every one or cover every model angle, animation, curb impact, collision damage state, garage view, or camera. It is not a comprehensive visual sign-off for all clipping.

## Human review

The complete Playwright suite passed eight tests in about 1.1 minutes. The suite includes home and race startup, driving/reverse/recovery, rival results, settings migration and invalid saved settings, gamepad controls, and all four event modes. A human gameplay session, a live GitHub Pages visit, other browser engines, and other hardware were not available in this run.
