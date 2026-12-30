# Unified simulation

The fixed-step path has one owner for each stage:

1. Input code supplies normalized driver commands.
2. Race logic applies gear transitions and event state.
3. Assistance settings modify steering, brake, and drive commands in the vehicle step.
4. The drivetrain calculates engine torque and per-wheel delivery.
5. Suspension and wheel contact calculate normal load and tire force.
6. Aerodynamic drag and downforce enter the same force and load calculations.
7. The vehicle body integrates linear and yaw motion.
8. Vehicle and barrier solvers resolve post-step contacts with mass and inertia.
9. Collision events update damage and player feedback.
10. The renderer interpolates the recorded state for display.

Player and opponent cars share the vehicle step and contact functions. No render code adjusts physical positions. Collision response occurs after each car's force integration, so the next wheel step sees the changed velocity and yaw state.

The split keeps the small game solver manageable. Tire forces and contacts do not iterate within a substep, and overlapping pairs resolve one after another. Fixed 120 Hz updates reduce frame-rate influence; collision edge cases still need a larger automated test matrix.
