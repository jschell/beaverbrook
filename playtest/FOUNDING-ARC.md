# Founding arc

2026-12-29 · [#24](https://github.com/jschell/beaverbrook/issues/24), child of [#8](https://github.com/jschell/beaverbrook/issues/8), first phase of the [engagement roadmap](../docs/design/engagement-roadmap.md).

## Slice 1a — rules, ledgers and migration

Status: implemented 2026-12-29 in rules, actions and minimal labels. The scene, card and goal work followed in slices 1b and 1c below.

### Player decision, consequence and recovery

- Two authored sites. The **meadow bank** (west bank, 4 units from the alder) cannot be dug: its entrance is wading depth today, a **low** dam makes it swimmable in normal flow only (about 0.33, falling to about 0.08 at low water), and a **medium** dam holds it through low water too (about 0.61 and 0.36) at greater cost. The **deep bend den** (east bank below the family dam) reaches deep water with a 3-effort dig (about 0.60, dry-proof) and needs no dam, but lies farthest from every food stand.
- A shelter needs 4 wood then 2 mud, 1 effort each, delivered to its site. Unspent deposits can be recovered; spent material never returns.
- The family moves into a finished shelter with a swimmable entrance (depth 0.32 or more). Moving uses the rest of the day's effort and happens once per weather cycle; moving back to the lodge follows the same rules. The old lodge keeps its stored wood and mud. Rest and food storage are offered at the occupied home only.

### Rules and representation

- State: `founding.home`, `founding.movedDay`, and per site `dug`, `stage`, `wood`, `mud`. `validFounding` rejects a dug meadow, living in an unfinished shelter, a future move day and non-integer deposits.
- Terrain: the bend excavation joins `groundHeight` and the water cache key.
- `activeHome(s)` and `homeDepth(s,id)` centralize home identity. `lodgeApproachDepth` now reads the occupied home, so rest penalties, family outlook and the journey witnesses follow the family.
- Shelter deposits enter the wood and mud conservation equations. Saves without `founding` load and gain nothing.
- Finished shelters are movement obstacles. The framework cannot be raised from inside its footprint, and a save cannot stand inside one.
- Actions: `siteDeposit`, `siteTake`, `siteTakeMud`, `siteDig`, `siteBuild`, `sitePack`, `moveIn`. Founding choices stay out of the dam planner.
- App (minimal): the nearby panel names a site with its entrance depth and next step; the map marks discovered sites and the occupied home; “Find home” points at the occupied home.

### Verification and limits

143 tests and build pass on Node 24.24.0 (CI uses 22); 7 tests are new. Two witnessed plans are asserted to differ: the **meadow plan** (teleported: medium dam at the authored suggestion across five sections, shelter, move in, cooldown, move back in a later cycle) and the **deep bend plan** (real movement: fell the willow, store at the lodge, draw wood, walk to the bend, dig, build, pack, move in, first night witnessed at the new home). The terrain test pins the asymmetric edges above. Tamper tests reject stage 3, an unfinished home, a future move day, a dug meadow, vanished deposits and standing inside a shelter. A headless Edge check on the WebGL renderer passed the existing browser flow with 0 failures; the site actions were not exercised in a browser.

Limits at the end of 1a: there were no shelter or site visuals yet, and the scene still drew the family at the lodge after a move. Site cards, the named kit, the reward beat and the discovery treat were not built. The meadow's suggested dam is an authored forecast; the planner preview remains the truth for a player's own plan. Nothing here is evidence of enjoyment.

## Slices 1b and 1c — shelter sites, site cards, the kit's ask and the new home

Status: implemented 2026-12-29. Rules from slice 1a are unchanged except for the pure card and goal text functions below.

### What a player sees

- **Shelter sites in the scene.** Each authored site draws a marker once it is known, then stakes once material is delivered, the framework, and a packed dome with a cosmetic cluster of flowers. Parts follow the rules stage through `updateShelters`; the dome is registered as scenery that fades in front of the camera. Digging the bend adds a visible entrance mouth at its approach point. The landscape rebuild key includes the bend dig, so the terrain and water update when it is dug.
- **The family follows the occupied home.** `updateFamily` reads `activeHome`: the adult swims or waits between the shelter and its approach, and is hidden when the player is far. Within about 3 units of a surveyed site the kit appears beside it and faces the player (`kit.userData.surveying`), so the named kit "comes along" without any pathfinding.
- **A site card in plain words.** `siteCard(s,id)` returns five kid-phrased parts in a fixed order: *What I saw* (entrance depth, shelter stage, whether the bank can be dug), *My guess* (the meadow's low-dam and medium-dam forecast, or the bend's dry-proof entrance), *What I still wonder*, *My options* (dig, deliver wood or mud, move in or rest, and the mud within reach), and *What happened*. The app renders them as separate lines in the nearby panel.
- **The kit's ask and the goal line.** After the first low-water outcome (`journey.completedDay`), `foundingText` replaces the free-exploration goal and hint in three stages: no progress → “The kit asks for room. Compare the two banks for a second home.”; any dig or framework → “Finish the shelter. Then the family can move in.”; occupied → “Settle into the new home. Keep its way in deep enough to swim.” The opening goal is untouched until that outcome.
- **Moment cards.** “A shelter is finished” when any site reaches stage 2, and “A new home” when the family moves in, naming the shelter. They share the existing card with the low-water and first-night cards. The HUD home line now reads “Way home is deep enough to swim” or “Shallow way home · costs 2 effort after rest” instead of naming the lodge.

### Verification and limits

148 tests and build pass on Node 24.24.0 (CI uses 22); 5 are new: the scene follows shelter stages and the occupied home and shows the dug mouth; the card's five parts and their content; the goal stages; the two moment cards and the home-aware HUD through a booted `explore-app`. The headless Edge check was extended with a founding section driven by real clicks on local actions from seeded saves that must pass the save validator: deliver, set down, dig, build, pack, move in, map, rest, and the three goal stages with their nudge hints. It passed with 0 failures on both the WebGL and the compatibility renderer, with no page or network errors.

Limits: the kit has no dialogue beyond the ask and the hint; it appears at a surveyed site rather than walking there. The heron discovery treat, sound and the meadow's "shortens a trip" payoff are not built. Browser evidence is desktop headless with mouse and keyboard only; nothing here is evidence that a child finds the arc, reads the card or enjoys it (#7).

## Addendum 2026-12-29 — the den moved

While building the [high-water pulse](FLOOD-PULSE.md) the deep bend den moved from (7.5, 11) to (8.5, 11.5) and its dig blend narrowed to 1.4. The wide dig blend had reached the den's own ground and lowered it from 0.95 to 0.30, so the dome floated above the terrain and its chamber floor dropped with it. The approach point is unchanged; the den keeps its bank height and still floods at the peak unless raised. Saves with the bend dug load unchanged.

The dry-cycle hold tests also found that the move cooldown message read `s.movedDay` instead of `s.founding.movedDay` and so always said “NaN days”; fixed in the same change, with a test that the stated wait matches the day a move becomes legal.

> Follow-up 2026-12-31 ([record](LIVE-CRASH-FIXES.md)): live play found the site card crashing after the east/aspen cut is dug — the authored meadow dam then stops planning and the forecast holds null targets, which the card dereferenced, freezing the game. The card now degrades in words; the regression test digs the east cut and asserts the card.
