# Collision validation

## Current repeatable checks

The simulation suite creates two cars with different preset masses and drives them into a high-speed head-on overlap. It checks that the event reports closing speed and impulse, that total longitudinal momentum remains within a small numeric tolerance, that post-impact kinetic energy is lower, and that damage grows with impact energy. Separate rear-end, side, and glancing cases check contact generation and yaw response away from a central impact. A barrier case checks outward velocity reduction; a scraped-barrier regression checks that along-wall speed is retained, the car aligns parallel without spinning, and the car keeps moving with finite bounded state. Recovery checks grounded wheel state and partial repair.

All five focused vehicle-contact cases and the barrier case pass. These checks are not a complete collision certification. The solver uses one SAT contact per pair, sequential impulse resolution, fixed-step updates, and bounded overlap correction. There is no warm starting, swept CCD, or scenery shape set.

## Next scenarios

Before release, add deterministic rear-quarter, corner-to-corner, stationary, parallel, repeated, multiple-contact, wet-road, and high-speed crossing tests. Compare angular response by contact location and mass. Record penetration after resolution and energy before and after each contact, including frictional loss.
