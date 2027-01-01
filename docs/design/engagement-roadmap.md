# Engagement roadmap

2026-12-28 (America/Los_Angeles). Planning artifact: the agreed order for the next gameplay and UX work, the decisions behind it, its known weaknesses and one recorded milestone deviation. Nothing here is implemented behavior unless a phase's implementation record says so. The [discussion register](../IMPLEMENTATION-BACKLOG.md) remains the status index and lists the tracking issues; this document does not close any issue or milestone gate.

## Scope

- Audience: curious players around ages 8–10+ first, adults second.
- Platform: the static browser playtest on GitHub Pages, local saves, no backend and no PWA.
- Main mode: Willow Cove/Creekside (`explore.html`). First Reach, First Creek and Shrub Seasons stay frozen references; port concepts, never engines or saves.
- Gameplay rules stay pure modules with tests; rendering and HTML controls stay separate ([repository guidance](../../AGENTS.md)).

## Decisions recorded 2026-12-28

| Question | Choice | Alternatives considered |
|---|---|---|
| First priority | Build the next slice now; fresh-player evidence (TEST-01) stays open and is not claimed | Run the human playtest protocol before building |
| Integration | Move toward one main mode at the M2 boundary | Keep improving the separate experiments |
| Audience | Ages 8–10+ primary | Adults/general first |
| Arc structure | Founding arc and dry-cycle outcome stay separate phases | Fuse both around one long dry spell |
| Family move | Costs the rest of the day's effort; one move per 6-day weather cycle | Flat 2 effort, reversible; a cooldown-free "Moving day" |
| Dry-cycle hold | Kept as a phase | Cut it |
| Order | 0 → 0.5 → 1 → 6 → 2 → 3 → 5 | Founding first, UX fixes last |
| High water | One telegraphed flood pulse, later phase | Creekside stays normal/dry only |
| Test harness | Normalize CRLF in the tests that read module source; CI stays on Node 22 | `.gitattributes` renormalization; bumping CI to Node 24 |

## Phases

Each phase states its player decision, visible consequence, recovery path and verification before implementation, as the [roadmap](../ROADMAP.md) requires. Every phase lands as its own issue, implementation record and register entry, updated together.

### Phase 0 — register the plan and restore the local test gate

Done 2026-12-28. Documentation plus a test-harness change; no gameplay change. The four test files that read module source now normalize CRLF line endings before stripping imports, so the suite runs in a `core.autocrlf=true` worktree. Local baseline under Node 24.24.0 / npm 11.21.3: 126 tests and build pass.

### Phase 0.5 — readable HUD basics and a first micro-win

Rules are unchanged. This comes first because the founding arc adds reading-heavy content, and building it on the current HUD would confound later playtests.

Status: implemented 2026-12-28. A headless desktop browser check passed on both the WebGL and compatibility renderers; native device acceptance stays open. See the [implementation record](../../playtest/HUD-BASICS.md). 2026-12-30: the twelve-word copy rule is now test-enforced across the rules-emitted strings and the static page, and pausing no longer consumes timed text ([follow-up record](../../playtest/URGENT-WATER-AND-COPY.md)).

- Player decision: none new; the current goal stays visible and instructions stay readable.
- Visible consequence: persistent goal text in the home panel summary; messages remain 20–25 seconds; storage warnings leave gameplay copy; a 12–13 px floor for text a player must read to act; live `prefers-reduced-motion` handling; a small day-1/2 card when the family first sleeps fed behind a swimmable doorway, promoting an existing feedback string.
- Recovery path: a save that fails validation is never overwritten silently. Restore reports why it was rejected, keeps the rejected text under a backup key, and only an explicit restart replaces it.
- Verification: tests for each restore outcome and the micro-win predicate; a copy review against sentences of 12 words or fewer; compatibility-renderer browser check with disclosure. Native device and player comprehension stay open (#7, #15).

### Phase 1 — founding arc in the main mode

A bounded child of [#8](https://github.com/jschell/beaverbrook/issues/8), in three slices: rules and ledgers first, then the survey, then building and occupancy.

Status: slices 1a–1c implemented 2026-12-29 (rules and ledgers, shelter sites and the family's move in the scene, the site card, the kit's ask in the goal line, and moment cards for a finished shelter and a new home). Site positions were fixed against the terrain: the meadow cannot be dug, so a low dam keeps it swimmable in normal flow only and a medium dam also holds it through low water; the deep bend reaches deep water with a dig and no dam. Still open from this phase: the heron discovery treat, sound, and whether the new home visibly shortens a trip. See the [implementation record](../../playtest/FOUNDING-ARC.md). 2026-12-31: live play found the meadow card crashing after the east cut is dug (the authored meadow dam then stops planning); fixed with a worded fallback, and the render loop hardened so one exception cannot freeze the creek ([record](../../playtest/LIVE-CRASH-FIXES.md)).

- Player decision: after the first low-water outcome, where a second home should go. The meadow site needs a new player dam and sits near food. The deep bend needs an excavated entrance, needs no dam, and puts deep water at the door, so loads can be swum.
- Visible consequence: a named kit asks for room and follows the player during the survey; each site gets a card in plain words (what I saw, my guess, what I still wonder, my options, what happened) including the mud it needs against the mud the creek has; the shelter rises through the existing stakes, framework and packed stages; the family moves; the creek's banks show a cosmetic response when the work is done; a heron may land at the new pond as a one-time discovery.
- Recovery path: the old lodge stays usable. Unspent deposits stay recoverable; spent material never returns. Moving back follows the same cost and cooldown.
- Verification: two witnessed strategies (meadow and deep bend) stored as data traces with an assertion that they differ, replayed both teleported and through real movement; legacy-save fixtures captured before the state changes; a seeded fuzz of the save validator; the first boot test of `explore-app.mjs`. Browser checks disclose the compatibility renderer.

Technical gates for the first slice, before any scene work:

1. Shelter wood and mud join the existing conservation equations; removal returns unspent material in the same action.
2. Migration runs before strict validation and updates `validJourney`; rejection never wipes a save (Phase 0.5).
3. Every new terrain input (site excavations, later the flood regime) is added to the water cache key.
4. Home identity is centralized as an occupancy-aware rules function; rest, store, the approach-depth penalty, map marking and the family route read it instead of the fixed lodge constants.
5. Site excavations use wide blends so the slope rule cannot trap the player; site coordinates satisfy the dam endpoint rules and avoid static trees.
6. The move has a minimum-effort guard and a visible "can move again in N days" countdown.
7. Runtime enforcement of the loose-pile cap, so long runs cannot create an unloadable save.

Review estimates below are planning inputs derived from the current rule code on 2026-12-28. They are not tested balance.

| Quantity | Estimate |
|---|---|
| Mud supply | 52 total (near bank 20, far bank 32); never replenishes |
| Existing mud sinks | Family dam packing 2; default low-span player dam 8; notching and re-raising spends again with no refund |
| Proposed shelter recipe | 4 wood, 2 mud, 2 effort |
| Day budget | 12 effort; 10 with a shallow approach, 8 with a shortage, 6 with both; travel costs no effort |
| Arc length | Deep bend 1–2 days; meadow 2–3 days, 4–5 with penalties; survey costs no effort |
| Session length | About 5–8 minutes per in-game day at expert pace, 10–15 at a child's pace |
| Food | Up to 6 food per day of regrowth against 2 per day demand; a cleared stand needs 3 rests; flooding above 0.25 pauses regrowth |
| Meadow entrance | To hold 0.32 depth through dry days behind a target-1 dam, the approach bed must be at or below −0.17; otherwise the existing 3-effort excavation makes the dam optional |

Two hazards the review found in the current map: both authored cuts end exactly on the willow and aspen coordinates, so a dug cut under a raised dam can silence two of three food stands; and the flat 0.95 banks appear to cap every pond below a target-3 crest. Confirm both in rules tests before relying on them.

### Phase 6 — one telegraphed flood pulse

- Player decision: how to protect the occupied home before an announced high-water day — deepen nothing and rely on a high chamber, raise the chamber, or move back until it passes.
- Visible consequence: the risk window is announced first; the water surface rises in staged steps above the normal bank line for one to two days, then falls.
- Recovery path: a flooded home strands the family in a recoverable state, never a losing one; a recovery window is declared.
- Verification: two witnessed strategies; tests that pulse-driven depth cannot complete a journey witness; an assertion that the water cache distinguishes the flood regime.

Scope limit: staged water amplitude only. The water solver computes no velocity, current, discharge or damage, and this phase must not invent them. Chamber clearance is ported as an authored rule with its own witnesses, not as hydrology.

Status: implemented 2026-12-29. See the [implementation record](../../playtest/FLOOD-PULSE.md). Two consequences to confirm with the user: the weather pattern is now 8 days (the pulse follows the three low-water days), and the move cooldown, decided as "one move per 6-day weather cycle", stays at 6 days rather than following the longer cycle, which is what lets a family move back to the lodge on the rise day. The amplitudes, chamber floor heights and the 2-effort wet-chamber cost are first guesses, not tested balance. 2026-12-30: the telegraph also rides the collapsed-panel goal line, so it no longer depends on the home panel being open ([follow-up record](../../playtest/URGENT-WATER-AND-COPY.md)).

### Phase 2 — a home held through a full dry cycle

Kept by decision, placed after the flood so the flood beat can differ from the dry nights.

- Player decision: prepare reserve food and water depth that last from the first dry morning through the three low-water days (the pulse now follows them; see phase 6).
- Visible consequence: an outcome card for the occupied home at the end of the cycle.
- Recovery path: the existing one-night outcome is unaffected; a failed cycle can be retried next cycle.
- Verification: the hold survives save and reload; sustained-interval checks use the same rules as play.

Known weakness, recorded rather than resolved: dry flow is a constant −0.25 on days 4–6, so those nights test the same condition. Holding enough food and resting three times satisfies it. This phase is an authored scenario-pattern adaptation with no generator, and its acceptance depends on observing whether players find the repeat meaningful (#7, #12).

Status: implemented 2026-12-29. See the [implementation record](../../playtest/DRY-HOLD.md). The hold is three fed low-water nights with a swimmable way home at one home; the forecast shows the run, the first hold at a home shows a card and repeats are feedback only. Two legal ways (the dug lodge entrance; the dug bend den) are witnessed through the rules. Because the hold completes on the pulse rise day, its message takes precedence over the rise message on that morning.

### Phase 3 — authored family reactions

- Player decision: none new; feedback accompanies existing state.
- Visible consequence: small authored scenes — the family celebrates a protected home, worries when food runs out, the kit follows a player who has just fed it — each with a text and icon equivalent, never replacing the real indicator.
- Recovery path: not applicable; scenes change no state.
- Verification: a state-to-scene table tested against rules state; motion skips under reduced motion.

Status: implemented 2026-12-30. See the [implementation record](../../playtest/FAMILY-SCENES.md). Eight scenes, chosen by a fixed table from changes the rules already record; each shows an icon and a text line in the HUD for 12 seconds beside the unchanged indicators, with a small authored motion of the existing adult and kit. The texts, the 12-second life and the cue set are first guesses.

### Phase 5 — bounded stale information

Demoted: in First Reach, scouting showed limited value, and to a child a wrong map reads as a bug.

- Player decision: whether to revisit a remembered place before relying on it.
- Visible consequence: remembered cells show their last-observed water and supplies with an icon and words ("seen 2 days ago"), never color alone; an old shoreline is never drawn as the current one.
- Recovery path: arriving updates the record and offers the feasible smaller action.
- Verification: a changed-keys test for movement; previews, map and hints read the same knowledge view.

Status: implemented 2026-12-30 as a bounded slice. See the [implementation record](../../playtest/STALE-MAP.md). Explored cells remember the water last seen and known places their stock, stamped with the game day and a water counter, so nothing ages while the player stands still. The map, the dam planner's preview and survey, and one nudge read that record; arriving on foot refreshes it and names a difference once. Safety indicators stay live and there is no line-of-sight occlusion. Nothing depletes a remembered supply except the player, so the smaller-action branch has no instance in play yet.

## Known weaknesses

1. Motivation. "The kit needs room" is thin on its own. The plan relies on a named kit who asks and reacts, a stated benefit on each site card, and an immediate visible world response.
2. Dominance. If the inherited home can be made fully viable with what already works, founding is optional. It is acceptable as an optional goal only if its payoff is felt: a second home that is visibly the player's own and shortens some trip.
3. Cooldown unit. "Weather cycle" is not a word the UI teaches. Phase 1 states the wait in days.
4. Evidence. No fresh player has played. Every phase here is a hypothesis until #7 runs.
5. Module identity. Cache-busting query strings loaded `explore-rules.mjs` twice in the browser. Resolved 2026-12-30: source imports are now canonical plain URLs and the build stamps one release tag across the whole module graph ([record](../../playtest/MODULE-IDENTITY.md)), so each module has one URL and one instance, water cache included.

## Recorded deviation

The [roadmap](../ROADMAP.md) states that M2 depends on a readable M0 and a tested M1 loop. On 2026-12-28 the user authorized M2-scope planning and rules/design work while those gates remain open: #1 native confirmation, #4 dam collision, the #5 storage-versus-presentation decision and fresh-player validation.

Accepted risks: founding rests on collision behavior a player may read as fake; water may still change abruptly at the reward moment; no player evidence supports the arc.

Exit criterion: the founding arc does not become the default Pages entry until #1 is confirmed on the affected device and #4 is dispositioned. The gate text is unchanged and is not treated as passed.

2026-12-30: the user authorized pushing and deploying the implemented slices to GitHub Pages while #1 and #4 remained open, after being told the exit criterion; the gate above stays unmet and unwaived in text. The founding arc ships inside the existing default entry (it appears after the first low-water outcome), which is how the user framed the authorization.

## Deferred

Journal entries and named accomplishments (G20), River Sense maturity stages, recruitment and succession simulation, consumer populations, storms, ice and structural damage, procedural variation, per-home inventories, a shared-forage wildlife event, substantial art and audio (#14). Each is deferred, not rejected; revisit after player evidence.

## Claims not to make

No phase may claim enjoyment, engagement, biological fidelity, hydrological realism or native-device performance on the strength of tests or developer walkthroughs. Two witnessed strategies are required before describing any outcome as multi-solution. Cosmetics are not ecology. A visual-only visitor is not an encounter system.
