# Gameplay verification

## Automated coverage

`pnpm check` passes type checking, lint, formatting, the production build and artifact verification, two release integration checks, and 28 deterministic simulation checks. Simulation coverage includes seeded roads, countdown, acceleration, shifting, braking, steering, reverse, surface grip, tire force limits, suspension travel, impact energy, head-on/rear-end/side/glancing contacts, player/NPC PIT asymmetry, damage scaling, barrier response, recovery, drafting, drift scoring, time-trial ghosts, AI spacing and results, dry and wet regions, and Endless traffic. Nine 60-second simulations span all three cars and courses. The scripted course controller follows a look-ahead target; these runs are not human play sessions.

The player/NPC contact regression checks both directions of the arcade fairness rule. Player contact strongly rotates the rival, while rival contact produces under five percent of the rival's yaw and lateral response on the player. A separate regression verifies AI-to-AI contact telemetry during the damage cooldown window.

The eight-test Playwright suite runs against the production build. It covers the home screen, race start, acceleration/braking/reverse/recovery, Sprint standings, old and invalid saved settings, gamepad controls, and startup/progress in Sprint, Time Trial, Drift, and Endless. A separate moderate gamepad handbrake slide with countersteer and braking returned to the road without a collision.

The production build was also compared with the pre-overhaul main build using the same fixed route seed and scripted controls. Peak lateral speed during a full-steering segment dropped from 14.99 to 3.79 m/s; during countersteer it dropped from 15.04 to 6.30 m/s; and during the boosted turn it dropped from 14.94 to 1.17 m/s. Both builds ran without page errors or failed requests. Their braking segments started at different speeds, so those stop times were not compared directly. This is a scripted comparison, not a human playability rating.

The Sprint simulation ran three fixed seeds for 30 seconds each. It recorded zero AI-to-AI contacts, a speed spread above 2.5 m/s, and eight distinct places. The production browser check also recorded no rival-to-rival contacts and rendered all eight results rows. Rivals hold spaced lanes and vary their pace. The checks do not establish mistake-free AI, side-by-side passing, or behavior in every impact scenario.

`pnpm test:driving` drives the production build through throttle, braking, a turn, countersteer, a stop, R reverse, and T recovery. All four wheels remained in contact in the sampled phases; pitch ranged from −0.055 to 0.055 rad. Peak yaw rate reached the 0.82 rad/s safety limit. The car slowed from 25.73 m/s to below 0.65 m/s in 1.66 seconds, R selected reverse in 16 ms, and the car reached −4.18 m/s after 0.65 seconds. It was close to the road edge after the hard countersteer; T returned it to the road. The browser reported no page errors or failed requests. This is a scripted check, not a human handling review.

`pnpm test:replay` exercises independent assist settings and the `raxorinne` route seed, then completes an offline production race and downloads the replay. The latest export was 587,263 bytes with VP9 video (49 packets) and Opus audio (30 packets). Decoding produced 172,800 samples at mean −33.7 dBFS and peak −23.3 dBFS. The browser reported no page errors or failed requests. The nine-case production stability matrix records frame pacing, wheel support, memory, errors, and screenshots.

## Human sessions still required

No human driving session was performed in this automated environment. Steering comfort, drift feel, close racing, damage readability, model clipping across all viewpoints, and extended-play enjoyment remain open. Other browsers and hardware were not tested. A live GitHub Pages visit also remains unverified. Record hardware, event, car, road, weather, assists, observations, and frame pacing before accepting those items in [the session report](GAMEPLAY_SESSION_REPORT.md).
