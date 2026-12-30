# Quality audit

## Scope and baseline

The overhaul starts from `origin/main` at `8800870a659bf1e5eadba0de23da635a37d7a56b` on `feat/complete-qaulity-overhaul`. The audit covers the TypeScript game, Vite's single-file build, controls, vehicle state, road surfaces, opponent logic, rendering updates, tests, and release workflow. The original worktree remains on `main`.

The baseline passed the repository's existing type, lint, format, simulation, build, and release-artifact checks. The old driving path still lacked signed reverse and used a simpler movement model, so that baseline did not establish physical consistency or driving quality.

## Findings

| Priority | Finding                                                                                 | Current state                                                                                                                                                                                                       |
| -------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1       | Vehicle movement, wheel force, and collision response needed one shared physical state. | Player and opponents now use the same four-wheel force step and contact solvers. Automated driving and collision checks pass; human handling still needs longer sessions.                                           |
| P1       | Reverse selection and motion were missing.                                              | Reverse uses a signed gear, waits for the car to stop, and is available from V or the manual shift controls. The production browser check confirms forward motion, braking, reverse, and recovery.                  |
| P1       | Grip did not account for combined slip, load, wet roads, and road material.             | A bounded friction ellipse and per-wheel contact now use load, surface, damage, and assistance settings.                                                                                                            |
| P1       | Damage and recovery needed a physical source and gameplay response.                     | Impact energy and contact region drive mechanical state; R recovers the car and partially repairs it. Body deformation remains a visual approximation.                                                              |
| P1       | Opponents needed to share the player's dynamics and react to traffic.                   | Opponents now use the same physics and collision functions, choose among lanes, slow for hazards, reverse after getting stuck, and account for damage.                                                              |
| P2       | Car body and wheel motion needed to follow simulated state.                             | Rendered wheel spin, steering, suspension, roll, pitch, reverse lights, and damage marks now read vehicle state.                                                                                                    |
| P2       | Road material visuals and physical grip needed common dimensions.                       | A shared track profile defines asphalt edge, curb, shoulder, and barrier locations.                                                                                                                                 |
| P2       | Verification lacked physics-specific and production-driving evidence.                   | Twenty simulation checks cover tires, reverse, impacts, damage, recovery, events, and traffic. A production driving frame has been inspected; a broad visual sweep and cross-device performance review remain open. |

## Known limits

The project has no deformable body solver, tire temperature or wear, scenery collision shapes, pit lane, fuel model, or online multiplayer. The contact solver is built for the game's small arcade field. It does not cover general rigid-body simulation. See the [defect register](DEFECT_REGISTER.md) and [release acceptance record](RELEASE_ACCEPTANCE.md).
