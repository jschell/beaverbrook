# G4 crossing geometry trial

This is a fixture-only experiment, not a shipped collision change. No claim is made about a settlement's travel advantage, playable route, or real dam physics. The G3 loaded route replays and physical-device work remain open. The geometry trial is integrated as an explicit fourth argument to habitatMove, but no normal gameplay call enables it.

## Current behavior and geometry

The existing `habitatMove` passes circular tree, lodge and shelter obstacles to `moveExplore`. Its axis-separated probes call `canStand` and check the upward terrain slope. Neither `canStand` nor the movement probes inspect dam geometry. `dam-placement.mjs` represents a planned span as adjacent line sections, each at most two units long; `dam-water.mjs` rasterizes packed sections as barriers to the water solver on grid-cell edges. Player collision and water therefore do not share barrier edges.

The regression fixture moves the real `habitatMove` across a line at z=-1 in the lab. Bare ground, stakes (level 0/frame 0), open frame (level 0/frame 1), packed section (level 1/frame 1), an open notch, a bank-end probe, and a natural-section representation all cross this probe line under the current rules. The three same-position stake/frame/packed runs end at identical coordinates. These are synthetic, unloaded, one-direction local probes, not demonstrations that all approaches are traversable. Existing terrain and other obstacles still apply; natural bank clearance is not established by the fixture.

## Opt-in trial

`dam-crossing-trial.mjs` models a packed section as a finite line with an explicit 0.32-unit player radius, a provisional value chosen to match the radius added to circular obstacles. Stakes, frame-only work and zero-level notches have no trial solid. A swept segment test prevents tunnelling through a solid; candidates list zero-level section centres and endpoints as geometric possibilities only. They are not marked ramps or verified routes.

For an old position inside a trial solid, a move must increase its clearance from each intersected solid, cannot enter another solid, and cannot cross the solid's centreline. This is a local escape experiment, not proof that every old save has an escape or can reach home. The sealing check rejects the player's intersection and a provided path crossing a proposed solid. It does not find a path or verify terrain, slope, water, material, work, input or return reachability; the caller must independently establish those before using it to authorize packing. No production action calls it.

`solvedWaterChanges` compares the current and resulting `creekWater(...).wet` solver maps and returns only cells changing wetness or water level by more than 0.02. It does not animate filling or infer flow velocity. The app now highlights changed cells on the map only where they are locally observed and mapped. It does not claim a solver-derived explanation of the lowest gap/bypass. Candidate gaps and endpoints must not be presented as proven escape routes or flow outlets.

## Evidence and remaining gates

`node --test tests/g4-crossing-trial.test.mjs` passes eight tests covering those local baselines, trial stage and end geometry, a short escape and through-wall rejection, the advisory seal guard, forward/reverse solver changes, and actual opt-in movement. A zero-cost natural section is kept non-solid, but actual bank terrain still determines passage. Existing `dam-work.mjs` already derives the next local wood or mud requirement from `sectionStep`; no trial crossing guidance is shown in the scene or HUD.

Before a collision experiment can be enabled, replay the completed G3 routes carrying loads in both directions with keyboard and stick through normal, dry and peak stages, including notch/rebuild, interrupted save and the lab. Establish accessible work, materials, rest and return paths with actual terrain and movement, not the geometric candidates alone. Validate all intersecting legacy saves, player-around-build prevention and sealing of the only return route. Implement and test truthful scene/HUD cues and actual solver-derived gap or bank-bypass identification before presenting them to players.

The reported white terrain flash was not reproduced or investigated here: no browser, renderer, camera angle, water stage or physical device was available for that observation. It remains a separate, open visual investigation. No user or device validation was performed.
