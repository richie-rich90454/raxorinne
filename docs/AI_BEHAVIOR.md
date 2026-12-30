# AI behavior

Opponents receive a driving target, then use the same vehicle dynamics, tire limits, suspension, drivetrain, surfaces, collision response, and damage state as the player. Their controller chooses among four lanes using distance, traffic, relative speed, corner shape, aggression, caution, and consistency. They slow for a car ahead and use reverse after remaining stuck at low speed.

Personality values alter lane preference, pace, caution, and how often the opponent reconsiders its route. There is no position teleport or direct racing-line correction. Difficulty changes the quality and pace of the target policy, not tire grip or mass.

The behavior is still a compact reactive controller. It does not plan multiple corners, negotiate detailed right-of-way, call a pit stop, or model formal racing conduct. Automated tests verify all cars move through the shared simulation and that traffic remains bounded in a long Endless run. Side-by-side decisions, contact recovery, and personality differences still need adversarial human review.
