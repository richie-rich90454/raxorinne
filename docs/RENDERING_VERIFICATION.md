# Rendering verification

The game still uses its custom WebGL 2 renderer and procedural vehicle and world geometry. Vehicle rendering reads physical wheel rotation and suspension travel, front-wheel steer, body roll and pitch, reverse gear, and damage state. Race rendering interpolates from the previous to current simulation state using the unused fraction of the 120 Hz step; it does not write interpolated positions back to physics.

The production browser suite checks the home screen and a live driving frame at 1280 × 800. The social preview is a separate 1200 × 630 production capture. The suite records JavaScript page errors and confirms the car can drive, reverse, and recover. I inspected the live frame and the home capture; both render correctly at those sizes.

The wider visual review remains open. It should cover all three cars, each camera, curbs, suspension travel, collision feedback, damage, garage, replay, and all course regions. The current captures do not establish those views.
