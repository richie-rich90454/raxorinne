# Collision model

Vehicles use oriented rectangular chassis shapes built from each car's body length and width. A sweep along track distance rejects distant pairs before a separating-axis test checks the remaining pairs. The contact point, normal, penetration, relative velocity, mass, and yaw inertia feed an impulse response. A friction impulse limits sliding, and a bounded positional correction reduces overlap. Track barriers use a separate plane contact: their normal impulse acts at the chassis centre to cancel outward velocity and preserve along-wall speed, while scraping aligns the car parallel to the barrier instead of spinning it or dead-stopping it.

Vehicle and barrier collision events carry impact speed, impulse, energy, and the affected body region. `Race.handleContacts` uses these events for cooldown, impact feedback, and damage. Opponent and player bodies go through the same solver.

This compact solver covers the contacts used by the arcade game. It uses one contact per overlapping pair and processes pairs sequentially. It has no persistent multi-point manifold, warm-started constraints, or swept continuous collision detection, and thin scenery has no collision shape. At 120 Hz, ordinary car-to-car motion spans several frames, but extreme crossing speeds still need adversarial tests.
