# Vehicle physics

Each car carries longitudinal and lateral velocity in road coordinates, yaw and yaw rate, four wheel angular speeds, suspension compression and velocity, damage, engine speed, and body heave, roll, and pitch. The player and traffic opponents use this state shape.

The fixed-step loop runs at 120 Hz. At each step, `src/physics.ts` reads the road frame and each wheel's surface, estimates load transfer, advances the suspension and wheel rotation, calculates longitudinal and lateral tire demand, caps combined force by available grip, then integrates body velocity and yaw. Aerodynamic drag and downforce are included. The collision solvers apply contact impulses after the vehicles move.

The three cars vary in mass, wheelbase, track, inertia, torque, gearing, brake torque, spring and damper rates, grip, and drive layout. The first two use rear-wheel drive; the third uses all-wheel drive. These are gameplay values, not measurements from homologated cars.

The model keeps the simulation compact. It omits a full 3D chassis, differential, clutch, tire temperature, and tire wear. Tests check bounded forces and stable sample contacts; professional-simulator accuracy has not been established. See the [physics foundations](PHYSICS_FOUNDATIONS.md), [tire model](TIRE_MODEL.md), and [unified simulation](UNIFIED_SIMULATION.md).
