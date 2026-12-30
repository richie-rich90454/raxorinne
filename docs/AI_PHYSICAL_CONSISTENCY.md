# AI physical consistency

The player and AI call the same `stepVehiclePhysics`, `solveVehicleContacts`, and `solveTrackBarriers` functions. Opponent control values select a lane, target speed, steering, throttle, braking, and optional boost. They do not assign a new route position or receive a different tire coefficient. Collision impulses and damage are applied to both sides of a contact.

The lane selector considers the player and nearby traffic, relative speed, distance, caution, aggression, and consistency. Opponents reduce target pace after damage and request reverse after remaining slow with a large path error. Personality values change actual pace and lane decisions.

Fairness checks currently cover shared state and bounded traffic in a long Endless run. They do not prove good side-by-side racing, clean defensive behavior, recovery after every impact, or personality separation over a full event. Those remain gameplay-session tasks. There is no rubber-band acceleration or grip advantage.
