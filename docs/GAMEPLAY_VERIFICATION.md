# Gameplay verification

## Automated coverage

`pnpm run test:simulation` passes 20 checks for seeded road frames, countdown, acceleration, shifting, braking, steering, reverse, surface grip, tire force limits, suspension travel, impact energy, head-on/rear-end/side/glancing contacts, damage scaling, barrier response, recovery, drafting, drift scoring, time-trial ghosts, all three regions in dry and wet conditions, and Endless traffic. The driving controller used in course tests follows a look-ahead target; those runs are scripted simulation checks, not human play sessions.

`pnpm test:browser` runs against the production build served by Vite preview. All four browser scenarios pass: the home screen, race start without page errors, a solo drive through braking/reverse/recovery, and migration from the previous storage namespace. The driving scenario disables the browser network after load and continues to play. Its screenshot was inspected; it shows a clean live driving view, though it does not cover collision damage, suspension movement, or the other cameras and menus.

## Human sessions still required

No human session has been performed in this automated environment. Before accepting the overhaul, play Sprint, Time Trial, Drift, and Endless with all three cars. Try braking into turns, countersteering, handbrake slides, reverse recovery, drafting, side-by-side passes, contact, wet and off-road surfaces, each camera, and damage settings. Record control feel, recoverability, AI behavior, visual defects, and sustained frame time in [the session report](GAMEPLAY_SESSION_REPORT.md).
