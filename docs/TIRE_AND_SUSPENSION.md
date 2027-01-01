# Tires and suspension

Every wheel has its own angular speed, slip ratio, slip angle, force, surface, normal load, contact flag, suspension travel, and suspension velocity. The renderer uses that state for wheel spin, steering, and surface placement; suspension travel feeds physics load transfer and body heave rather than moving the wheel mesh.

The tires use a slip-based response capped by a friction ellipse. Available force depends on surface friction, per-wheel normal load, load sensitivity, tire damage, and rear grip reduction while drifting. Braking and cornering therefore draw from the same traction budget. ABS reduces excessive braking slip, traction control limits driven-wheel slip, and stability control adds bounded steering and brake corrections.

Suspension uses separate spring and damper response at each wheel, with static compression, acceleration-based load transfer, 0.18 m travel, and a bump-stop load near the travel limit. The body receives filtered roll, pitch, and heave values. This is a four-corner approximation; suspension links, camber curves, anti-roll bars, and unsprung mass are not individually simulated.

Automated checks cover road grip ordering, wet grip reduction, grounded wheel contact, travel bounds, body roll response, and force limits. The inspected production frame confirms the car and road render together, but it does not show wheel travel or a curb hit. Those still need a focused driving review. See [surface definitions](PHYSICS_FOUNDATIONS.md) and [validation](COLLISION_VALIDATION.md).
