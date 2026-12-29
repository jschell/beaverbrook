# Founding arc

2026-12-29 · [#24](https://github.com/jschell/beaverbrook/issues/24), child of [#8](https://github.com/jschell/beaverbrook/issues/8), first phase of the [engagement roadmap](../docs/design/engagement-roadmap.md).

## Slice 1a — rules, ledgers and migration

Status: implemented in rules, actions and minimal labels. Shelter and site visuals, site cards and the reward beat follow in slices 1b and 1c.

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

Limits: there are no shelter or site visuals yet, and the scene still draws the family at the lodge after a move, so a move is not yet shown. Site cards, the named kit, the reward beat and the discovery treat are not built. The meadow's suggested dam is an authored forecast; the planner preview remains the truth for a player's own plan. Nothing here is evidence of enjoyment.
