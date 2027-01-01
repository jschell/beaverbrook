# Willow Cove — playable opening

> Live-play fix (2026-12-31): the first live defect report (a day-5 freeze) is [fixed](LIVE-CRASH-FIXES.md) — the meadow card no longer crashes after the east cut is dug, the survey no longer crashes with a sealed family dam, and a drawing error can no longer freeze the creek: the game keeps running and shows a one-line report. The reporting player's save resumes on the fixed build.

> Warning-visibility update (2026-12-30): high-water warnings now ride the always-visible goal line while the home panel is collapsed, a wet chamber opens the supplies notes itself, and decision copy is held to [sentences of twelve words or fewer](URGENT-WATER-AND-COPY.md) with a test. Reading ease itself is still unobserved (#7).

> Remembered-conditions update (2026-12-30): [the map remembers](STALE-MAP.md) the water and supplies you last saw, stamped “seen N days ago” with a ○ where they may have changed; the dam planner and one nudge read the same memory, and arriving at a changed place says so once. The family, food and home indicators stay live.


> Family-scenes update (2026-12-30): [authored family scenes](FAMILY-SCENES.md) comment on changes the rules already record — supper home, the way home swimmable, a new home, a wet or dry chamber, a low food pile, a hungry night — with an icon and a line in the HUD for 12 seconds and a short motion of the adult and kit. The indicators stay. Authored only; no player has seen one.


> Dry-spell update (2026-12-29): [the dry-cycle hold](DRY-HOLD.md) counts three low-water nights that were fed, with food left, behind a swimmable way home at one home; the forecast shows the run and the first hold at a home shows a small card. See the new record for evidence and limits.

> High-water update (2026-12-29): [the high-water pulse](FLOOD-PULSE.md) makes the weather pattern 8 days: after the three low-water days the creek rises for two days, falls overnight, and a finished shelter's chamber must be raised or the family must wait out the peak at the lodge. Numbers are first guesses; nothing is destroyed.

> Founding update (2026-12-29): [the founding arc](FOUNDING-ARC.md) adds two shelter sites shown in the scene, a five-part site card, the kit's ask in the goal line after the first low-water outcome, and a family move into a finished second home with a swimmable entrance. Rest, the family and the journey witnesses follow the occupied home. The heron treat, sound and player validation remain open.

> HUD update (2026-12-28): [HUD basics and safe save restore](HUD-BASICS.md) adds a live goal in the panel summary, 22-second messages, a 12 px text floor, live reduced-motion handling, a small “A good first night” card and a safe restore for rejected saves. The test count below is this record's original verification, not the current total.

> M1 update: [wood, framework and sealing mud](M1-CONSTRUCTION.md) now governs production Creekside/lab construction. Wood builds a frame; mud packs the effective crest. Older one-wood-per-level costs below describe the preceding experiment. Saves retain paid structures and inventories; ordinary play receives no free stored materials. See the new record for current costs, sources, evidence and limits.

> Tracking audit (2026-11-11): [current discussion dispositions and issue queue](../docs/IMPLEMENTATION-BACKLOG.md). This record describes its named experiment; historical verification counts do not claim current human/device validation.

The default Pages entry opens Creekside at the established family home. The goal is to help the family through **one low-water night, with food left for tomorrow**. This is a bounded proof of concept, not the complete founding/colony game.

See [M0 stabilization](M0-STABILIZATION.md) for the terrain-occlusion correction, family-role introduction, optional state-based family notes and 105-test verification record. Native flash confirmation and player comprehension remain open.

## Implemented experience

- The first invitation is to bring a leafy branch home. After the first delivery, messages fade after 22 seconds (12 when this record was written); optional “Need a nudge?” advice responds to current conditions and stays until dismissed.
- A small “A good first night” card marks the first night the family eats fully behind a swimmable way home on any water stage. It is an early acknowledgment, not the low-water outcome below.
- Players can browse for food, prune mixed loads, harvest stands, deepen the lodge approach, improve the family dam, excavate the two authored hauling cuts, explore or place a new dam. No prescribed work sequence or prerequisite skill tree.
- The main HUD describes family access, stored suppers, weather and energy. Exact supplies and river values are available in collapsed notes; local actions remain visible. “Find home” turns the camera without moving the player.
- A family adult and kit respond visibly to food and water access. The adult uses an authored swimming route when the entrance is accessible and waits on the bank otherwise. These are visual responses to real rules, not autonomous workers or a general animal AI simulation. They do not create or consume extra supplies.
- The first observed overnight water drop records the actual previous water height. A pale marker at the creek shows that height during low water. An older save already in low water receives no invented historical measurement.
- An outcome appears only after resting from a dry day with approach depth at least 0.32, the family actually eating two food, and at least two food remaining afterward. Normal-flow rests and merely witnessing the drop do not qualify. Dry flow begins on day 4; the earliest outcome is day 5. It does not certify survival of the entire dry period.
- The outcome card closes with “Keep exploring”; resources, weather and construction continue. Failed nights can be recovered from in the same world.
- Stored wood can be withdrawn in loads of up to two, transferring existing stock rather than granting materials.

## Save compatibility

The existing Creekside save key is retained. Optional journey metadata migrates on load without granting supplies or changing terrain. An old save does not receive an unearned completion. The placement lab retains its separate save. First Reach remains a separate rules engine and experiment.

## Verification

103 automated tests pass, including entrance-plus-food and raised-pond-plus-food strategies, setback recovery, no completion from normal-flow rest, save migration/validation, stock conservation, and family animation/old-water-marker behavior. Production build passes.

Browser verification in the compatibility renderer exercised a fresh start, mixed first delivery, entrance excavation, two food deliveries, the day-4 drop, and the day-5 outcome. Native WebGL performance and phone layouts still need device testing. Automated/browser checks establish behavior, not enjoyment or age suitability.

## Next human playtest

Ask a new player to start without spoken instructions. Observe whether they can identify the family need, choose an improvement, understand the water drop and explain why their plan worked. Record confusion, unwanted repetition and their next self-chosen goal. Compare an entrance strategy with a dam strategy. Do not treat completion alone as evidence that the session was fun.

Remaining limits: authored terrain and two cuts; simplified food, weather and water; no erosion; dam logs are hydraulic barriers rather than movement obstacles; no colony progression, procedural scenario generator or full food web. The HUD still uses explicit local work buttons. Those are subsequent design decisions, not features silently claimed by this opening.
