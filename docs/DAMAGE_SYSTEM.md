# Damage system

Impact damage comes from contact energy per vehicle mass, the configured severity, and the contact region. A clean, low-speed brush creates little state change; a faster impact can affect the body, the nearby tires and suspension, steering, brakes, and engine. Damage values are clamped to [0, 1]. Opponents lower their target speed when mechanical damage accumulates.

The **Damage** setting scales the response from 0 to 100; zero disables mechanical consequences. Press T or use the configured Recover control to place the player back within the track, stop the car, restore a grounded wheel state, and partially repair mechanical and cosmetic values. Recovery is available during a race.

Visible damage is a deterministic scratch overlay driven by body damage. Panels do not deform, individual lights do not break, and attached parts do not move. Engine, brake, steering, tire, and suspension damage affect the simulation, but the HUD gives limited feedback. A later visual pass should add clearer component feedback and inspect damage after real impacts.

The implementation uses collision energy rather than random hit penalties. See [damage validation](DAMAGE_VALIDATION.md) for tested severity cases and remaining visual work.
