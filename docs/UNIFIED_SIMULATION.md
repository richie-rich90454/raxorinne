# Unified simulation

The fixed-step path has one owner for each stage:

1. Input code supplies normalized driver commands.
2. Race logic applies gear transitions and event state.
3. Optional assistance settings modify steering, brake, and drive commands in the vehicle step. A hard steering and boost governor stays active in every mode, including Drift, and with optional assists disabled.
4. The drivetrain calculates engine torque and per-wheel delivery.
5. Suspension and wheel contact calculate normal load and tire force. Longitudinal and lateral force demands share each wheel's friction ellipse, and the grip-bounded yaw target uses the same surface and tire grip.
6. Aerodynamic drag and downforce enter the same force and load calculations.
7. The vehicle body integrates linear and yaw motion. Body-coordinate velocity derivatives include yaw-rate coupling, while suspension load transfer uses inertial acceleration without those coordinate terms.
8. Vehicle and barrier solvers resolve post-step contacts with mass and inertia.
9. Collision events update damage and player feedback. The safety envelope then bounds yaw rate and sideslip for the player and every opponent.
10. The renderer interpolates the recorded state for display.

Player and opponent cars share the vehicle step and contact functions. No render code adjusts physical positions. Collision response occurs after each car's force integration, and the safety envelope runs after contact resolution so collision impulses cannot leave an unbounded yaw or sideslip state.

The split keeps the small game solver manageable. Tire forces and contacts do not iterate within a substep, and overlapping pairs resolve one after another. Fixed 120 Hz updates reduce frame-rate influence. The safety limits keep steering inputs and post-contact states inside a playable range; severe impacts can still push a car off the track. The wheel and chassis model remains a bounded arcade approximation rather than a general rigid-body solver.
