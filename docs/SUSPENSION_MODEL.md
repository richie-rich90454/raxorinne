# Suspension model

Each corner has independent spring travel and velocity. The target combines static compression, surface height, heave, and longitudinal and lateral load transfer. Spring and damper forces move the wheel state toward that target. Travel is limited to 0.18 m; crossing the limit adds a bounded bump-stop load. Unsupported surfaces can remove wheel load, while the current road query keeps the generated road and surrounding terrain supported.

Car presets use different spring and damper rates. Body roll follows lateral acceleration and centre-of-gravity height; pitch follows longitudinal acceleration; heave follows total wheel load. The renderer places each wheel using its own compression and rotates the body using those attitude values.

The model does not contain control arms, anti-roll bars, camber curves, unsprung mass, or a full vertical chassis solver. The shared terrain profile limits curb height to centimetres, so curb response is a small suspension disturbance rather than a jump. Visual wheel contact and curb response must still be checked in motion.
