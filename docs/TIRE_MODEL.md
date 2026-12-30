# Tire model

Each wheel estimates longitudinal slip from wheel circumferential speed and local ground speed. Lateral slip comes from wheel velocity and steering angle. A stiffness response produces longitudinal and lateral force demand; a friction ellipse scales both components together when demand exceeds the wheel's available force.

Available force is the wheel's normal load multiplied by surface friction, car grip, load sensitivity, tire condition, and drift grip. Load sensitivity is deliberately mild: the coefficient is proportional to load ratio raised to −0.12 and clamped from 0.78 to 1.22. This prevents the outer tire from gaining grip linearly with transferred load while keeping forces stable.

Road queries blend asphalt, curb, shoulder, and off-road materials through shared profile widths. Rain multiplies paved grip by 0.72 and reduces off-road grip by 0.84. Sand, gravel, and snow use different off-road friction and rolling resistance. ABS reduces excessive brake slip. Traction control cuts driven torque after wheelspin, while stability control adds limited yaw correction.

The model borrows from friction-circle and brush-style approximations. It is not fitted to measured tire data. It does not calculate carcass temperature, pressure, camber thrust, tire wear, or transient relaxation length. Tests verify the force bound and surface ordering; a driver still needs to review the handling in play.
