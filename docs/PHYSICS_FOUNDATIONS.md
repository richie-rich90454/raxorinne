# Physics foundations

## Coordinate system and units

The simulation uses track distance `s` and lateral distance `x` as planar position, metres for distance, seconds for time, metres per second for velocity, radians for angles, kilograms for mass, newtons for force, and newton-metres for torque. The road frame supplies curvature, grade, banking, and surface height. Body heave and individual wheel travel approximate vertical motion; the chassis has no independent 3D position.

Each car preset supplies mass, wheelbase, track width, yaw inertia, centre-of-gravity height, wheel radius, engine and brake parameters, and suspension rates. This gives the solver one consistent set of dimensions for load transfer, tire force, yaw response, and contact geometry.

The current Veloce R, Kestrel 90, and Arden LM presets weigh 1,795 kg, 1,664 kg, and 1,313 kg. Their spring, damper, brake, and engine settings were raised with the chassis mass so the cars keep usable launch, cornering, and stopping response.

## Step order

`src/main.ts` accumulates frame time and advances races in 1/120 second increments. `Race.tick` processes input and gear state, then the player and each opponent call `stepVehiclePhysics`. That function updates steering and assists, wheel/suspension state, drivetrain torque, tire contact, body acceleration, and pose. The race then resolves vehicle contacts and barriers, applies damage and feedback, reapplies the driving safety envelope, and checks gates and finish conditions. Rendering interpolates state after simulation.

The main loop is the authoritative fixed-step path. `stepVehiclePhysics` also subdivides larger direct calls, up to eight substeps. Body-frame velocity derivatives include the yaw-rate coupling terms; acceleration used for suspension load transfer and body pitch/roll excludes those coordinate-only terms. This prevents rotation from inventing extra weight transfer. Rendering does not change the authoritative state.

Every car passes through a driving safety envelope after each physics substep and again after collision resolution. It limits body sideslip to `max(1.2 m/s, |v| × tan(0.16))` normally, or `tan(0.34)` while drifting, and yaw rate to a grip and speed limit clamped between 0.15 and 1 rad/s. A stationary car with no throttle or brake input is held at rest, and a barrier scrape straightens the car along the barrier while preserving along-wall speed. Optional high-speed steering assistance extends turn-in authority, corner braking slows the car for upcoming bends while steering, and wall guard adds an inward steering nudge near barriers; each can be toggled independently in settings. The limits apply with optional driving assists disabled and to both the player and AI. This is an arcade guardrail against runaway spins, not a promise that every collision or input keeps the car on its intended line.

## Chassis references

Porsche's 911 GT3 RS materials describe individually controlled adaptive damping and driver-adjustable chassis settings. Raxorinne uses the appropriate software concepts—per-wheel damping state and configurable stability and traction assistance—without claiming to reproduce Porsche's hardware or calibration. See the [Porsche model page](https://www.porsche.com/singapore/en/models/911/911-gt3-rs/911-gt3-rs/) and [911 GT3 RS press kit](https://pnr-prd2-pub2.newsroom.porsche.com/dam/jcr%3A46a23375-e7ee-4507-a577-d9761b784d33/992%20911%20GT3%20RS%20Press%20Kit%201.pdf#page=16).

## Known limits

This is a planar rigid-body approximation with a four-wheel vertical model. It omits chassis flex, full suspension geometry, differential dynamics, tire temperature, and a 3D contact solver. The safety envelope is an arcade handling limit, not a promise that a car will stay on the racing line after a severe impact. Friction, braking, rolling resistance, and drag intentionally dissipate energy, so tests check bounded behavior and expected losses instead of perfect energy conservation.
