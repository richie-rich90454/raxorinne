# Release acceptance

Use this record to track implementation and verification separately. The branch is ready for review; it has not been merged, pushed, published, or deployed.

| Area                     | Evidence required                                                                                                 | State                                                           |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Git safety               | Feature branch based on the recorded `origin/main` commit; original worktree stays on `main`.                     | Verified by worktree and branch inspection.                     |
| TypeScript, lint, format | `pnpm check` completes without errors.                                                                            | Pass.                                                           |
| Simulation               | Tire, reverse, contact, damage, recovery, AI, course, and mode regression checks pass.                            | 20 simulation checks pass.                                      |
| Browser gameplay         | Production build starts and drives forward, stops into reverse, moves backward, and recovers without page errors. | All four Playwright scenarios pass.                             |
| Offline                  | With the self-contained page loaded, disabling network does not stop the race.                                    | Passes in the production driving scenario.                      |
| Visuals                  | Inspect home, live driving capture, wheels, damage, cameras, garage, and results.                                 | Home and one live frame inspected; broader review remains open. |
| Performance              | Measure frame pacing and memory on more than one hardware class.                                                  | Headless SwiftShader measured; GPU-backed hardware remains open. |
| Pages artifact           | `pnpm run build:pages`, verify the artifact, and open `/raxorinne/` offline.                                      | Pass. Preview started the race offline without page errors.     |
| Documentation            | All implementation and limitations match the branch.                                                              | Updated with browser evidence and open limitations.             |

Remaining limits include simplified tire and suspension models, no full soft-body deformation, no scenery collision, no pit lane or tire wear, and no swept continuous collision detection. The live GitHub Pages deployment cannot be verified from this local branch without publishing it, which is explicitly out of scope.
