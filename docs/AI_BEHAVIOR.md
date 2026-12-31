# AI behavior

Sprint rivals share the player's vehicle physics, tire limits, suspension, drivetrain, track surfaces, and barriers. Their controller chooses steering, throttle, braking, and gears. It does not teleport a car or change its grip. Vehicle contact has one deliberate arcade exception: a rival receives forty times the player's collision response when either hits the player, so rivals cannot PIT the player while the player can spin rivals out. Player damage from those contacts is reduced to four percent.

Rivals hold one of four spaced lanes and use different pace and corner-speed targets. A following rival brakes early when a car ahead is close. If it stays stuck, it backs up through the simulated reverse gear before returning to forward drive. Different car presets and pace profiles produce different speeds and finishing distances.

The lane commitment is deliberate: it keeps the field apart and reduces rival-to-rival weaving. Sprint rivals do not attempt side-by-side overtakes yet. The simulation and production browser checks found no AI-to-AI contacts across the tested seeds and run lengths, but close racing, impact recovery, and a full human-driven event still need review.
