# Damage validation

Damage accumulation is deterministic for a given collision event and severity. The update uses contact energy divided by vehicle mass, clamps the result, and directs wear to the body region and nearby wheels. Front, side, and rear contacts affect different mechanical state. Engine output, steering angle, tire force, brake torque, suspension rate, and AI target speed read those values.

The automated impact check compares low- and high-speed head-on contacts, confirms that both vehicles receive region damage, and verifies greater body damage from the larger event. A separate check confirms engine damage lowers acceleration and brake damage lengthens stopping response. Recovery checks a stopped, centered vehicle, reset attitude and grounded wheels, and partial repair.

Visual verification is incomplete. The current damage art uses scratch marks driven by body damage; dents and broken components are not modelled. A future pass should capture controlled contacts at multiple speeds and inspect whether HUD and visible state make mechanical impairment clear.
