# AI physical consistency

Sprint rivals use the same fixed-step vehicle physics, tires, suspension, drivetrain, and track barriers as the player. Their controller sets steering, throttle, braking, and gear changes. It does not move a car directly or give it extra grip. Player-versus-rival contacts use a deliberate arcade fairness rule: the player gets 0.04 response and the rival gets 1.6, so NPCs cannot PIT the player and player contact can spin an NPC out. Player damage from vehicle contact is scaled to 0.04; rival damage is unscaled.

Each Sprint rival holds one of four spaced lanes. The controller varies pace and corner speed by car and driving profile, then eases off when another car is close ahead. A stuck rival uses the drivetrain to back up and rejoin under the same physics. The lane commitment keeps the field predictable and cuts down on rival-to-rival contact; it does not model side-by-side overtaking.

## Verification

- The simulation test ran 30 seconds on each of three fixed course seeds. It recorded zero AI-to-AI contacts, a speed spread above 2.5 m/s, and eight distinct finishing places.
- The production browser test ran the single-file build for 14 seconds. It recorded zero AI-to-AI contacts, a rival speed spread above 1.5 m/s, and verified all eight rows on the Sprint results screen.
- The vehicle-contact regression builds both player-attacks-rival and rival-attacks-player side contacts. It checks that a player-initiated hit gives the rival over 15 times the player's yaw response, while an NPC-initiated hit gives the player under five percent of the rival's yaw and lateral response. Player contact damage is also at least 15 times lower.
- AI-to-AI impact telemetry is counted even while damage feedback is inside its cooldown window; a regression test covers that ordering.
- The results screen sorts by distance, gives every driver a unique place, marks finished cars, and shows the remaining distance for cars still on course.

These are automated checks with the player left at the grid. They do not prove clean side-by-side racing, behavior after every kind of impact, or good competition over a whole human-driven event. Those still need a human driving review.
