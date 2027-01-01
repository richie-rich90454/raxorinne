# Raxorinne: full-debug handoff

## Assignment

Continue the complete defect audit of Raxorinne in this worktree. Treat this as an active engineering task, not a request to summarize the existing work. Reproduce defects, fix them in the project, add focused regression coverage, and rerun the relevant production checks. Keep working until the in-scope audit has concrete results. Do not claim that every possible bug is gone; record what was actually checked and any remaining verification gap.

The player-facing target is a forgiving, enjoyable arcade racer. Physics should feel coherent without making routine driving a simulation challenge. The car should remain bounded and recoverable under boost, braking, steering, reverse, contact, and surface changes. Make reverse immediate and clear, keep recovery rare, and prevent NPCs from PIT-ing the player while allowing player contact to spin out rivals. Rivals should share the same vehicle physics, keep clear of one another, have visibly different paces and outcomes, and appear in a complete final leaderboard.

## Worktree and safety

- Active repository: `C:\Users\rjian\Downloads\raxorinne`
- Required branch: `feat/complete-qaulity-overhaul`
- `C:\Users\rjian\Downloads\raxorinne` is now checked out on the feature branch. The `main` branch commit is unchanged and can be switched to from this primary worktree; no other worktree currently has the `main` branch checked out.
- The former Codex feature worktree at `C:\Users\rjian\.codex\visualizations\2026\12\30\01a2c534-d644-7572-aec6-9b26abb2b4fd\raxorinne-complete-qaulity-overhaul` is now detached at the same base commit and kept as a safety copy with its previous uncommitted state and audit artifacts. The tracked diff hashes were matched after transfer; keep this copy for the baseline and generated audit artifacts.
- A detached `raxorinne-main-baseline` worktree and the `.baseline-main-compare/` copy inside the safety worktree contain the pre-overhaul baseline. Keep them intact; they are needed for comparisons. The comparison script can read the baseline HTML at `C:\Users\rjian\.codex\visualizations\2026\12\30\01a2c534-d644-7572-aec6-9b26abb2b4fd\raxorinne-complete-qaulity-overhaul\.baseline-main-compare\dist\index.html`.
- There are existing branch modifications and untracked audit scripts/artifacts. Inspect `git status` before editing. Do not reset, clean, delete, or overwrite work just because it is untracked. Do not merge, push, publish, or deploy.
- The user previously said not to use computer-use automation. Use source inspection, CLI checks, and scripted Playwright tests; do not take over the desktop/browser UI.

## Product requirements carried forward

Preserve TypeScript, Vite, custom WebGL 2 rendering, offline play, single-file HTML output, and GitHub Pages compatibility. The project is AGPL-3.0-only and has 20 repository keywords. Events are Sprint, Time Trial, Drift, and Endless. The default/randomized route seed uses the `raxorinne` prefix. Replay export must download video with audio. Realistic-physics options are separate toggles, and reverse is part of the drivetrain with a visible reverse indication.

Audit all of the following as interacting systems, not isolated modules:

1. Startup, saved-settings validation/migration, menus, event selection, mode transitions, settings toggles, and reload persistence.
2. Fixed-step timing, units, coordinate conventions, force accumulation, wheel state, suspension travel/contact, tire load and combined-slip bounds, braking, steering, grip recovery, wet/off-road surfaces, boost, and stability assists.
3. Every car model and state-driven animation: wheels, body, lights, reverse indicator, damage, camera, garage, HUD, menus, and clipping at useful angles and during motion.
4. Collision/contact ordering, barriers, damage severity, repair/recovery, and player/NPC PIT asymmetry.
5. AI spacing, pace variation, contact telemetry, avoidance, stuck detection, reverse/rejoin behavior, surface response, damage response, fairness, distinct outcomes, and the final places/speeds leaderboard.
6. All four event modes, keyboard/touch/gamepad mappings, pause/resume, camera changes, assist toggles, audio, and offline behavior.
7. Replay capture, audio synchronization, media decode, download filename/type, and replay behavior after the race.
8. Performance and stability in production builds, offline loading, base-path routing, single-file artifact contents, CI, and Pages artifact verification.

## Work already completed and evidence

The prior audit made these product and test-harness changes. Read the current code before changing them:

- `src/core.ts`: validates stored settings (enum indices, ranges, and fixed-size color arrays); malformed or out-of-range data falls back instead of crashing. A browser regression covers corrupted saved values.
- `src/race.ts`: AI contact telemetry is recorded before damage/feedback cooldown skips. A simulation regression covers the missed-count case.
- `scripts/verify-production-stability.mjs`: production-browser stability matrix uses installed Chrome/Edge fallback, an ephemeral port, cleanup, assertions for duration/scenario count and wheel-support gaps, and records frame/memory/error data and screenshots.
- `scripts/compare-production-builds.mjs`: baseline/candidate production comparison now has an installed-browser fallback and cleanup. It still uses fixed ports 4192 and 4193; assess port-collision behavior and move to ephemeral ports if appropriate.
- `playwright.config.ts`: browser test artifacts are isolated in `test-results/browser` so they do not erase the stability report.
- `tests/browser/game.spec.ts`: 8 production tests cover home/start, keyboard forward/brake/reverse/recovery, Sprint rival standings, settings migration, invalid stored settings, fake gamepad, and startup/progress in all four modes.
- `tests/run.cjs`: 28 deterministic simulation checks, including boost/steering stress, suspension, damage, collision asymmetry, AI, and events.

Last observed verification results:

- `pnpm check` passed after the last code, script, and documentation edits: TypeScript, ESLint, Prettier, 28 simulation checks, build, `verify:dist`, and the release integration test. The Pages build, artifact verification, and release integration test were repeated successfully from the Downloads worktree after the transfer.
- `pnpm run test:browser` passed all 8 tests against the production build.
- The 9-scenario offline production stability run passed 60 simulated seconds per car/course case: 3,599–3,600 frame samples each, about 16.67 ms mean and 17.1 ms p95, no unsupported wheel samples, no page errors or failed requests. It ran on one Windows machine with Intel Arc Pro 140T and HeadlessChrome 159; sampled JS heap was about 7.3–19.6 MiB.
- `pnpm run test:replay` passed offline. The latest export was 587,263 bytes, VP9 with 49 packets and Opus with 30 packets. FFmpeg decoded 172,800 audio samples; mean level −33.7 dBFS, peak −23.3 dBFS. There were no page errors or failed requests. The observed randomized seed was `raxorinne-9ya6yd`.
- `pnpm run test:driving` passed. In the latest run all four wheels were supported in sampled phases; pitch was −0.055 to 0.055 rad, peak yaw rate reached the 0.82 rad/s safety limit, and peak sideslip angle was 0.256 rad. The car slowed from 25.73 m/s to below 0.65 m/s in 1.66 seconds; R selected reverse in 16 ms; reverse reached −4.18 m/s after 0.65 seconds. A hard countersteer brought the car close to the road edge; T recovery returned it to the road. This is an important feel risk to investigate, not evidence that every input is safe.
- A production comparison used the same fixed seed and scripted inputs on main and candidate builds. Peak lateral speed changed from 14.99 to 3.79 m/s in a full-steering segment, 15.04 to 6.30 in countersteer, and 14.94 to 1.17 in a boosted turn. The braking phases started at different speeds and are not a valid direct comparison. Both runs had no page errors or failed requests.
- `pnpm run build:pages`, `pnpm run verify:dist`, and `pnpm run test:integration` passed. The single-file HTML was 135,370 bytes. No live Pages deployment was done.
- The main worktree was clean. Nothing was merged, pushed, or deployed.

These results are snapshots, not a guarantee of zero defects. The stability matrix sampled wheel state on rendered frames, not every physics tick. The visual audit inspected a stability screenshot and the Sprint standings; it did not inspect every saved screenshot, car angle, collision state, camera, or damage animation. There has been no human driving review, no other browser/device matrix, and no live Pages visit.

## Required next-model workflow

1. Start by checking the active worktree, branch, status, repository instructions, and the actual current diff. Preserve all user work and the baseline. Do not assume this handoff is the only changed file.
2. Read `README.md`, `docs/QUALITY_AUDIT.md`, `docs/DEFECT_REGISTER.md`, `docs/GAMEPLAY_VERIFICATION.md`, `docs/GAMEPLAY_SESSION_REPORT.md`, `docs/RELEASE_ACCEPTANCE.md`, and the physics/AI/tire/suspension docs. Compare their claims with current code and fresh outputs; fix stale or overstated claims.
3. Inspect the complete runtime path from input to physics, race state, collision/damage, AI, rendering, replay/audio, and release build. Follow values across module boundaries. Look for unsafe assumptions, non-finite state, incorrect clamps, double application, stale state, mode-specific branches, persistence edge cases, and resource cleanup.
4. Build a defect list with a reproducer and severity before editing. For each real defect, add the smallest useful regression test, fix the implementation, rerun that test, then run the broad checks. Do not count a test as proof of a gameplay behavior it does not exercise.
5. Use seeded adversarial runs across every car and surface with extreme and alternating inputs: boost + steering, countersteer, simultaneous brake/turn, reverse transitions, handbrake, gamepad axes, boundary contact, car-to-car impact, recovery, damage, and frame-time stalls. Assert finite state, bounded yaw/sideslip, sane wheel support, no teleporting, no runaway energy, correct standings, and no unhandled errors. Include combinations and long runs, not just one happy path.
6. Compare actual production artifacts against main using matched seeds and comparable initial conditions. Preserve raw reports/screenshots under ignored `test-results` and summarize only values the report supports. Fix port conflicts and cleanup holes in audit scripts.
7. Review visual captures by actually opening and inspecting them. Cover every car, camera, garage, wheel/suspension pose, reverse, damage tier, collision, HUD, and finish board. Record inspected views and defects; do not label saved-but-unseen captures as reviewed.
8. Run the full local CI sequence: `pnpm check`, `pnpm run test:browser`, `pnpm run test:replay`, `pnpm run test:driving`, the full 9-case production stability run, and `pnpm run build:pages`, `pnpm run verify:dist`, `pnpm run test:integration`. Investigate and fix failures; do not dismiss flakes without reproducing and explaining them.
9. Check the current pinned GitHub Actions and dependency versions against authoritative release sources if the release audit depends on “latest.” Do not update versions blindly; update the lockfile and rerun the applicable checks.
10. Finish with `git diff --check`, fresh branch/status checks, and a clear report separating fixed defects, passing evidence, remaining known limitations, and unverified areas. Do not say “bug-free” or “never loses control” unless the claim has a defensible, defined scope. Keep main untouched; do not commit, merge, push, or deploy without the user explicitly asking.

## Final report expectations

The next model should end with a short but specific account of: defects found and fixed; the tests and production scenarios run; measured outcomes; notable regressions or tradeoffs; visual and platform coverage; branch safety; and anything still open. If a defect is found, keep working on it instead of ending after a diagnosis. If a test cannot run, state the exact blocker and continue with independent checks.
