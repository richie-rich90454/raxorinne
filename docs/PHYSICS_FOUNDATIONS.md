# Physics foundations

## Coordinate system and units

The simulation uses track distance `s` and lateral distance `x` as planar position, metres for distance, seconds for time, metres per second for velocity, radians for angles, kilograms for mass, newtons for force, and newton-metres for torque. The road frame supplies curvature, grade, banking, and surface height. Body heave and individual wheel travel approximate vertical motion; the chassis has no independent 3D position.

Each car preset supplies mass, wheelbase, track width, yaw inertia, centre-of-gravity height, wheel radius, engine and brake parameters, and suspension rates. This gives the solver one consistent set of dimensions for load transfer, tire force, yaw response, and contact geometry.

## Step order

`src/main.ts` accumulates frame time and advances races in 1/120 second increments. `Race.tick` processes input and gear state, then the player and each opponent call `stepVehiclePhysics`. That function updates steering and assists, wheel/suspension state, drivetrain torque, tire contact, body acceleration, and pose. The race then resolves vehicle contacts and barriers, applies damage and feedback, and checks gates and finish conditions. Rendering interpolates state after simulation.

The main loop is the authoritative fixed-step path. `stepVehiclePhysics` also subdivides larger direct calls, up to eight substeps. Rendering does not change the authoritative state.

## Chassis references

Porsche's 911 GT3 RS materials describe individually controlled adaptive damping and driver-adjustable chassis settings. Raxorinne uses the appropriate software concepts—per-wheel damping state and configurable stability and traction assistance—without claiming to reproduce Porsche's hardware or calibration. See the [Porsche model page](https://www.porsche.com/singapore/en/models/911/911-gt3-rs/911-gt3-rs/) and [911 GT3 RS press kit](https://pnr-prd2-pub2.newsroom.porsche.com/dam/jcr%3A46a23375-e7ee-4507-a577-d9761b784d33/992%20911%20GT3%20RS%20Press%20Kit%201.pdf#page=16).

## Known limits

This is a planar rigid-body approximation with a four-wheel vertical model. It omits chassis flex, full suspension geometry, differential dynamics, tire temperature, and a 3D contact solver. Friction, braking, rolling resistance, and drag intentionally dissipate energy, so tests check bounded behavior and expected losses instead of perfect energy conservation.
