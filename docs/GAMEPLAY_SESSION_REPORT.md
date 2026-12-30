# Gameplay session report

## Automated production session

The Playwright suite runs against Vite's production build. Its driving scenario starts a solo Time Trial, goes offline after the page loads, holds W until the car moves, brakes to a stop, selects reverse with V, backs up, and recovers with R. It checks the simulation state and browser errors. All four browser scenarios passed. I inspected the driving capture: the car, road, roadside scenery, camera, and HUD are visible and render cleanly. This frame does not show a collision, suspension travel, or damage.

The simulation suite also runs a look-ahead controller through all three regions in dry and wet conditions, compares active driving with throttle-only input, and keeps Endless traffic running for 430 simulated seconds. It passes the 10 km progress and 20 clean-pass bounds. In the Sprint comparison, active driving completes the 2.4 km event in about 98 simulated seconds at rank 1; throttle-only input is still behind the start line after 140 seconds and finishes at rank 8. These are automated inputs and do not represent a human driver's impression.

## Human review

No human driving session was available during this run. Comfort, steering feel, drifting quality, AI conduct, damage readability, and enjoyment after extended play remain unverified. Human gameplay review is still open. Add the reviewer, hardware, event, settings, measured frame pacing, and observed defects here after a real session.
