# Willow Cove gameplay, story and reliability plan

2027-01-01 · Review of [0fcbe11](https://github.com/jschell/beaverbrook/tree/0fcbe11554a157f5d700a1221f7f3a1068cc3fcb) · R1–R6 implemented; device and player validation open. G1, G2, S1 and S2 implemented; V1 protocol and scripted baseline ready, participant evidence open. G3 route evidence and settlement feedback, G4 default-off collision trial and feedback, G5 knowledge and map changes, and S3 family moments are delivered with follow-up gates open; see the [settlement record](../../playtest/SETTLEMENT-G3-G4-G5-S3.md). G6 onward remains proposed. See [opening implementation record](../../playtest/OPENING-G1-G2-S1-S2.md). See [R1–R6 implementation record](../../playtest/RELIABILITY-R1-R6.md). This supplements the [engagement roadmap](engagement-roadmap.md) and [milestones](../ROADMAP.md). Existing gates, including physical device and fresh-player evidence, remain open. The six December slices are already in the main game.

## Review and direction

The strongest moment is watching a shallow way home become swimmable because of something you built. The player can see the problem, make a prediction and watch the family respond. The weakest transition comes after the first low-water night. The celebration suggests another crossing, the goal asks for more room, and a stale-route hint can send the player elsewhere. An already viable lodge makes moving expensive for a benefit the game barely demonstrates. A player who builds early or returns to the lodge can be asked to finish an already finished shelter.

The eight-day calendar offers a good dramatic reversal. Water that helps the family swim can reach the chamber two mornings later. Currently three identical dry nights reward repeated resting, and overlapping messages can hide why the family struggled. Make the player's own choice visible in the next scene. Preserve the option to remain at the lodge, the ability to explore early, and a forgiving recovery. The test of the chapter is whether a child can show someone what changed, why it happened and what they would try next.

Review basis — rules, HUD, input, scenes, placement, knowledge, save validation, [earlier critique](../reviews/gameplay-design-review.md), [paper scenario](riverbank-refuge-paper-candidate.md), implementation records and issues. On Node 24.24.0 the existing app, founding and flood suites passed 32/32. Additional temporary probes used the app VM and imported rules. They used synthetic inputs where stated. No browser, device, child or balance study was performed for this review.

## Delivery order

|Wave|Packets in suggested order|Exit evidence|
|---|---|---|
|A · protect progress|R1, R2, R3 · implemented; validation open|Failure injection and save round trips|
|B · make advice trustworthy|R4, R5, R6, G1 · implemented; validation open.|Current actions and explanations agree across three homes|
|C · test the opening|V1 scripted baseline and protocol; G2, S1, S2 implemented; player validation open|Observe a first journey, record where guidance failed|
|D · make places matter|G3, G4, G5, S3 · implemented slices / follow-up open|Walk two routes and one stay-home path, verify costs and recovery|
|E · close the chapter|G6, S4, S5 · next|Two weather cycles, recovery and return after reload|
|F · evaluate|P1, V1 repeat, V2|Device traces and player decisions determine further investment|

### Contract for every implementing agent

1. Read AGENTS.md, the current backlog, linked issue, current source and named implementation records. Recheck the baseline since main may have moved. Pick one packet, add its ID and PR to this table or the backlog, and note dependencies. Avoid simultaneous edits to the same app or journey files.
2. Paths for runtime modules below are relative to playtest/ and tests to tests/. Reproduce defects before changing code. Add a failing regression first. Keep decisions in pure modules, render from their results and use habitatOptions / habitatAction for real actions. Preserve the placement lab, older experiments, save keys and ledger invariants. No automatic telemetry. New state needs legacy fixtures, migration before validation, rejection tests, round trips and bounded size.
3. Run npm ci, npm test and npm run build with Node 22+. Run targeted suites during development. Serve dist/ over HTTP for UI changes. Exercise keyboard, touch-sized layout, reduced motion, pause/resume and reload. Record actual browser, renderer and device. A VM stub cannot certify rendering or touch.
4. One reviewable PR per packet or closely coupled fix. Update [backlog](../IMPLEMENTATION-BACKLOG.md), affected issue and playtest record with steps, evidence, limitations and remaining gates. Keep all tests passing. For a failed design trial revert the presentation or rule change while retaining compatible save readers. Never silently discard progress. A packet with pending human evidence stays marked implemented / validation open.
5. Proposed names, dialogue, timings and thresholds are trial values. No new economy, AI, procedural map, paid service, audio dependency or ecological claim is required.

## A · Protect progress

### R1 · P0 · Enforce loose-load capacity before spending resources · #3 #15 #24

**Reproduced with a synthetic, validator-accepted boundary state.** In habitat-rules.mjs, start fresh with construction and flexible placement, add 500 loose one-wood loads at (2,2), increase woodHarvested by 500 and stand at PATCHES[0]. Confirm loadHabitat accepts JSON. From that state fell produced 505 piles. Independently prune then drop produced 501. Both new saves failed to load. This establishes a reachable transition from valid input, not its frequency during normal play.

- Share MAX_LOOSE between loadHabitat and habitatOptions. Compute the exact number of new piles from the same yield calculation as fell. Drop needs one slot. Audit all loose.push and spread-based additions, including refunds. Reject the entire action before effort, patch, cargo or ledger mutation. Never truncate a pile.
- Show remaining space and a feasible recovery, such as storing the carried load or collecting a pile. Keep store, pickup and delivery usable at capacity. For existing oversized saves, preserve the original and offer export. Consider a separate recovery reader only with full accounting checks.
- Add habitat tests at 499, 500, exactly enough space for a full stand, and one slot short. Prove refused commands leave deep-equal state and successful ones round-trip. Repeat pickup, delivery and retry. Verify X and the touch drop button give the same reason.

### R2 · P0 · Make restore and restart safe across all entry points · #15 #23

**Reproduced.** In explore-app.test.mjs boot with malformed text, press Escape, hold W for 60 ticks of 50 ms. The disabled Resume button is bypassed, the menu disappears and the only write is the backup. The old slot survives while new play silently goes unsaved. Inspection also shows backup success is announced even if its write throws, and a failed read can fall through to a fresh write on boot.

- In explore-app.mjs model empty, restored, rejected and read-unavailable separately. Guard setPause(false) and input centrally. Block writes to an unread or rejected slot. Permit an explicitly labeled temporary session only if its unsaved status stays visible. Retry reading without overwriting.
- Make restart a cancel-first confirmation for existing progress. Verify the backup write before promising a copy. Offer a local raw download if unavailable. Require an explicit replacement choice. Do not overwrite a prior distinct backup silently. Restore focus on cancel and keep the lab key separate.
- Extend VM storage doubles for read-only failure, backup-only failure, quota, blocked storage and recovery. Test Escape, direct resume, tab order, cancel, confirmed restart and reload. Original bytes must survive all non-confirming paths. Repeat with a valid day-5 save.

### R3 · P1 · Keep autosave independent of drawing · #15 #23

**Reproduced.** Boot oneLoadFromHome() with the existing throwing scene double. Resume, hold W for 100 × 50 ms. Healthy rendering gave two periodic writes, throwing gave zero. Pausing then saved the changed position. The current fault line guarantees saving even when it fails.

- Separate input/simulation, periodic persistence and presentation in explore-app.mjs. Run the dirty-state save after a successful simulation step even if HUD, projection or scene throws. Keep the next frame scheduled in a finally path. On simulation failure stop input and preserve the last coherent state. Keep R2 write locks.
- Report storage and drawing independently, deduplicate recurring console/alert messages and offer pause/reload. Avoid continuing blind movement through a prolonged blank scene. Apply the same boundary to action-triggered HUD refreshes.
- Extend the throw test beyond two save periods, compare reloaded position and supplies, inject HUD-only and quota failures, then recover. Assert unchanged frames do not write and a failed write remains retryable. If persistent faults pause movement, verify the last valid movement is flushed before pausing.

## B · Trustworthy decisions

### R4 · P1 · Derive forecasts from actual water and available actions · #24 #25

**Reproduced with day overrides.** On fresh flexible construction state at day 4, siteForecast for meadow target 1 returned depth 0.085 against a 0.32 swim threshold. siteGuess still said it worked now. On day 6 floodForecast told a lodge family to raise or move even though its chamber was safe.

- In founding-rules.mjs separate today, next dry and peak verdicts. Derive them from preview depth, dryDepth and chamberOutlook. Share a swim predicate with homeStatus. Distinguish a swimmable entrance from a dry chamber. Show below-water wording for negative clearance. Preserve null-target handling after the east cut and explain limited previews and existing placed dams.
- In flood-rules.mjs and journey-rules.mjs use one forecast model for goal, hint, card and rest preview. A safe home needs no intervention. For an unsafe one distinguish available, missing supplies, cooldown, and safe waiting. Use moveIssue and current resources without implying the player is standing at the target.
- Sweep days 1–16, all homes, raised/unraised, low/medium, neither/one target available, east cut, placed dam and held cargo. Compare text to numeric verdicts and enabled actions. Include normal, dry, rise and peak copy tests. Ensure partial knowledge stays labeled.

### R5 · P1 · Make relocation and delivery consistent · #2 #8 #24

**Observed in source and rule probes.** A stage-2 shelter with completedDay and lodge occupancy gets “Finish the shelter.” The menu and nearby lodge text still recommend resting there after moving. Only store counts in advanceJourney, while siteDeposit can feed a household. Food is shared globally even though several strings imply separate larders.

- Create a pure home summary from activeHome, site status, stored food and local material balances. Reuse it in explore.html, explore-app.mjs, habitat-rules.mjs and journey-rules.mjs. Label food as shared and identify where wood and mud are actually held. Reserve lodge-only terms for the physical lodge.
- Replace the broad stage>0 test with separate surveyed, deposited, frame, finished-but-shallow, ready, occupied and returned states. Offer feasible alternatives on cooldown. Count food actually delivered at either home from the state delta. A material-only delivery must not trigger supper. Keep historical counters compatible.
- Replay lodge → bend → lodge and lodge → meadow → bend, including early construction, mixed loads, empty-handed visits and reload. Compare map marker, pause instructions, recovery hint, rest location, counters, scene and goal. No completed building should request another framework.

### R6 · P1 · Record what really happened overnight · #25 #26 #27

**Source risk requiring a legal replay.** The dry-through-high-water card checks only the state immediately before the water falls. Raising a chamber on the peak after the family already got wet can change that verdict. journeyFeedback also checks hold.last against the current day on unrelated actions, so a later action that morning can repeat the hold message instead of its result.

- Build a fixture from flood.test.mjs founded(), pre-deliver raise materials, enter the peak unraised, raise then rest. Compare to raising before peak, moving during the pulse and staying wet. Capture the chamber outcome at exposure, keyed to home and weather cycle. Define the award as continuous dry occupancy over the chosen interval. Unknown legacy history must never earn an unverified award.
- Emit hold feedback only on a new rest transition with a changed count. Derive one fact list from before/action/after for notices, scene and chapter card. Preserve action results and wetness/shortage warnings even when a celebration wins. Scope repeated moments explicitly.
- Test saving mid-pulse, a rescued wet chamber, a dry chamber, moving, simultaneous hunger and flood, a day-7 hold followed by browse, and rejected actions. Require exactly one correct explanation per event, with no phantom awards.

## C–E · Gameplay and story implementation

### G1 · P1 · Give the player one reliable next action · after R4–R6 · #2 #17 #23

The HUD currently combines a goal, hint, scene, work direction, panel details and moment card. primaryHabitatAction can choose entrance or takeWood ahead of rest and moveIn can consume the remaining day. A busy screen makes the cost of E easy to miss.

- In habitat-rules.mjs return a common action descriptor with label, cargo outcome, effort, time advancement and blocked reason. In explore-app.mjs show exactly what E or the large touch action will do. Require a deliberate choice for relocation, felling, permanent excavation or losing materials. Keep common deliveries single press. Recompute on execution and reject a changed target.
- Arrange explore.html / explore.css around one immediate task, one compact home/weather line and an expandable detail area. Urgent safety remains visible. Deduplicate scene and hint text. Disable world input behind modal confirmations, return focus and clear held input on dismissal.
- Test standing near overlapping wood, mud and work, moving out of reach during confirmation, holding E, canceling a move and recovering with a full load. Verify at 375×667, 667×375 and 1024×560 with keyboard, 44px touch targets, long text and reduced motion. No unwanted day or effort change.

### G2 · P1 · Make the first trip teach the loop · after G1 · #6 #7 #23

- In journey-rules.mjs expose the first unmet need using current cargo, food delivered, way home and overnight outcome. Begin with a family request, show a nearby known leafy source, replace that cue with home while hauling and show what rest consumes once delivered. The six starting food units mean survival alone cannot prove the player learned delivery.
- Reuse existing face-home and projected work indicators in explore-app.mjs. Give one optional “Show me” cue per step. Clear it on success or dismissal. If the willow is bare, suggest a known stocked alternative or exploration. Handle dropped cargo, first-night success before delivery and returning players without restarting a tutorial.
- Add fresh-run app tests for browse, prune, wood-only deposit, accidental drop, spending all effort, rest-first, skip and reload. Observe unaided time to first useful delivery, wrong turns and ability to explain supper. Trial target is one self-directed trip within five minutes. Revise the cue if players follow arrows without understanding the trip.

### S1 · P1 · Give the household a reason to act · after G2 · #2 #7 #27

Working chapter title **The way back**. The adult remembers a high-water mark. The kit wants to swim home carrying supper. The player learns why a deeper doorway helps and why a higher floor matters later. “Pip” is a proposed local nickname for the kit. Check existing copy before adopting it.

- Add a pure story-beats.mjs module for beat ID, speaker, trigger, short text, cue, fallback and priority. Feed it actual transition facts from R6. Render via family-scenes.mjs and the existing HUD. Keep speakers distinct in text. Show speaker plus one line, with optional detail and reduced-motion equivalents. No blocking conversation or mandatory quest.
- Opening adult line — “See that pale stripe? Water once reached this high.” Only use it beside a real visible mark, otherwise “The creek falls soon. Can we still swim home?” The kit on first food delivery — “You found supper! Can I show you my swimming spot?” First shallow return — “My paws touch bottom here.” After an improvement show the adult using the route only when it is actually passable.
- Persist bounded seen IDs for one-off lines in an optional versioned story record. Migrate missing fields without replaying old milestones. Do not store prose. Test alternate first actions, missing landmarks, hunger, reload and repeated transitions. Verify optional lines stay under the copy limit and never displace danger.

### S2 · P1 · Turn the first success into a choice · after S1, R5 · #7 #8 #24

- Replace the generic first low-water card with a short account of the actual solution. The adult asks “Where should we spend the next dry spell?” Offer keep this home, look near food, follow deep water and decide later. State what the family values before committing. An unexplored site gets a clue, never hidden terrain or exact stock.
- Store only optional intent in the S1 record. Derive progress from actual shelters, observed sites and occupancy. Selecting a direction must spend nothing and move nobody. Let the player change intent from Home. Reconcile already built, already occupied and moved-back saves with a meaningful current goal. Keep free exploration and early founding legal.
- Wire goal, nudge, home panel and map to the same intent. Show lodge maintenance as a complete path. Test every choice, dismiss/reopen, early bend, depleted mud and intent change after a deposit. Verify the next hint matches the choice and construction can diverge without a dead end.

### G3 · P1 · Make the settlement tradeoff measurable · after S2 · #6 #8 #24

- Add a test-only route runner using habitatMove at fixed steps and habitatAction for load pickup, delivery and rest. Use the same starting food, weather and cargo for all homes. Record walk/swim time, laden distance, effort, construction costs and remaining mud on day 1, low water and peak. Include the return journey. Reject blocked or teleported solutions.
- Compare lodge with improved access, meadow with low and medium dams and dug bend. Record the break-even number of recurring trips separately for time and materials. If meadow has no useful food route or bend lacks a swimming advantage, change one authored path or resource position in a trial fixture, revalidate terrain, old saves, obstacle clearance and water, then decide whether to adopt it.
- In founding-rules.mjs replace the five equally prominent paragraphs with a short benefit, cost still required and risk. Expand for evidence. Show measured last-trip feedback only after real travel. Never guarantee a shorter route based on straight-line distance. Keep lodge flood safety visible.
- Ship a route table, replay fixtures for both builds using real movement, and one viable stay-home trace. Require a distinct demonstrated advantage for each claimed benefit. If absent, remove the claim and keep balancing open.

### G4 · P1 · Make building readable and crossings believable · after G3 · #1 #3 #4 #5

- First record existing passage across bare ground, stakes, open frame, packed crest, notch, bank ends and natural sections. Map actual collision probes in explore-rules.mjs and habitat-rules.mjs to dam-placement.mjs geometry. Reproduce the white flash separately with camera angle, renderer and water stage before changing materials.
- Trial rule in fixtures first — stakes pass freely, a packed segment blocks direct swimming, a marked bank ramp or notch offers a crossing. Show the route and next local wood or mud requirement through dam-work.mjs and explore-scene.mjs. Prevent building around the player or sealing the only return route. Test old saves intersecting new solids with a reversible escape path.
- After packing, highlight where water actually changed and identify an open gap or bank bypass using solver results. Preserve instantaneous solver physics for this trial. Do not imply storage, velocity or gradual filling. A visual transition must leave collision and depth indicators truthful.
- Replay G3 routes with loads in both directions, keyboard and stick, normal/dry/peak, notch and rebuild, interrupted save and lab. Require reachable material, work, rest and return paths. Keep collision trial off by default if a route fails. Record physical-device flash status separately from geometry tests.

### G5 · P2 · Make remembered information useful · after R4, G3 · #9 #22 #28

- knowledge-rules.mjs currently falls back to live water for a missing distant record while a place marker can say unknown. The 3D view extends beyond the observation radius. Set a shared policy for observed, remembered and unknown across map, preview, survey and hints. Keep active-home safety live. A missing record must never silently supply a current comparison.
- In dam-planner.mjs and survey-view.mjs mark unknown baselines explicitly and label intended water separately. Give crowded markers a selectable list. Pin one player-selected route and show “Last seen before the creek fell” only when relevant. Place a concise change notice on arrival and offer a legal response, including digging at the bend. Do not interrupt an unrelated food or flood goal.
- Test missing/corrupted records, same-day digging, peak to normal, arrival while discovering a new place, repeated visits and lab. Compare a remembered shallow route with its current state and confirm no free map refresh. If fresh players mistake memory for a defect, trial a live map with historical comparison opt-in before expanding fog.

### S3 · P2 · Show what the family gained · after S2, G3 · #2 #24 #27

- Add three conditional scenes using S1 IDs and family-scenes.mjs. Lodge after a protected return — “We still know the way, even when the creek is low.” Meadow after a food delivery — “I can see our supper patch from here!” Use only with a visible stocked patch, otherwise acknowledge the delivery. Bend after swimming in with cargo — “I floated it all the way to the door!” Require an actual continuous swim or soften the line.
- Capture the route fact at arrival before cargo is cleared. Position adult and kit from activeHome and actual water. A cosmetic heron may visit a newly retained pond once if in view. Give the lodge and bend equally visible family moments. Hide impossible motion, supply equivalent text, skip offscreen cues without consuming the payoff.
- Test three branches, a site-to-site move, returning after evacuation, missing resources, reload and day-8 flooding. One reward per qualifying event, no inventory changes. Ask players to describe a benefit after seeing it. Cut unsupported dialogue before adding more scenes.

### G6 · P2 · Give each weather decision a consequence · after R4, R6, G3 · #5 #25 #26

- Keep the eight-day weather pattern and fixed six-day move windows as the baseline. A day-6 move can be followed by a day-7 move. Display the next legal day from the same helper as moveIssue. Never promise a rolling six-day wait. Compare against synchronized windows only in fixtures, since that can remove evacuation.
- Add a rest preview in habitat-rules.mjs and explore-app.mjs derived from the actual next-state rules. Summarize food after supper, tomorrow's access, expected effort penalties and time to peak. Include the reserve needed for a dry hold. Highlight newly changed risks without requiring confirmation on every safe rest.
- Trial the existing weather with different decisions on days 4–6 — prove access, resupply or improve a route, then choose flood preparation. Make no extra chore mandatory. If three rests still dominate in V1, trial one explicitly forecast change in dry depth in a separate fixture. Re-run water cache keys, both solvers, all paths and legacy saves before adopting any amplitude change.
- Test normal→dry, final dry→rise with a hold, raised peak, forced wait, hungry wet home and normal recovery. Provide legal raise, evacuation and wait traces across two cycles, including one with no spare mud. Accept if players can predict the next consequence and recover. Do not increase penalties merely to force activity.

### S4 · P2 · Let a setback become part of the story · after G6, S3 · #25 #27

- At the rise, have the adult point to the known high-water risk and the kit ask a concrete question. “Will our beds stay dry?” If the floor is already safe, acknowledge the work. During a wet peak show the family together on high ground, state what was lost in effort and when water falls. Preserve hunger information simultaneously.
- In story-beats.mjs select the falling-water scene using R6 exposure history. Distinguish prepared, sheltered at the lodge, wet then recovered and moved during the event. Example after recovery — “The water fell. Next time we can raise the floor.” Suppress the suggestion if already raised. Let the family return without a forced rebuild.
- Exercise all four paths including raising after exposure, changed occupancy, unknown history, a saved peak and subsequent cycles. Never congratulate a flooded family for staying dry. Observe whether players can explain recovery unaided.

### S5 · P2 · End the chapter and invite another attempt · after S4 · #7 #8 #12

- Offer a chapter close after a witnessed low-water success and a subsequent observed return to normal after a peak. A first success on the morning of the rise qualifies. A missed dry hold, remaining at the lodge or getting wet cannot disqualify a recovery. Do not invent past events on migration.
- In journey-rules.mjs derive a recap from verified actions and homes. In the moment card show one thing the player changed, the family response and one unresolved possibility. “What would you try on the other bank?” Provide continue here, revisit another route and view memories. Keep a compact optional journal of bounded event IDs and days. Never auto-reset the save.
- Test lodge, meadow, bend, early founding, delayed dry success, skipped choice, returning household, two cycles and closing/reopening the card. One chapter close per save. Continue must preserve the day, world and cargo. Ask what happened in the child's own words before prompting for replay.

## Evaluation and release

### P1 · P2 · Measure movement under load · after R3, before expanding state · #15 #29

- Add a repeatable benchmark outside timing-sensitive CI assertions. Seed opening, partly explored and 2,304-record saves. Time clone alone, habitatMove, observation, UI and save separately. Replay a fixed 60-second path with map closed/open, planning and a 400 ms stall. Record device, renderer, runs, median and p95 frame time, long frames and bytes per save. Existing desktop clone estimates are hypotheses for tablets.
- If tracing shows cloning drives missed frames, trial copy-on-write knowledge buckets in habitatMove. Copy each modified record before writing. Preserve WeakMap identity contracts, unchanged old snapshots and JSON shape. Keep action semantics and arrival detection identical. Compare against baseline with deterministic input and full ledger/state equality.
- Reject optimization on parity failure or unmeasured device benefit. Keep the benchmark even if no change ships. Re-run after story state is added. Include throttled saves during rendering failure.

### V1 · P1 · Observe first use and compare revisions · after R1–R3 for baseline, repeat after S5 · #7

- Run a baseline on the stabilized build before new guidance, then use fresh participants for the revised build. Aim for 3–5 willing players per round around the intended age with guardian permission. This is a formative trial. Record anonymous observations locally with no automatic uploads. Use matched devices and the same starting conditions. Never overwrite a family save.
- Start with “Help this family get ready for low water.” Observe for up to ten minutes without directions. Record first movement, useful delivery, accidental actions, requests for help and first prediction before rest. If stuck, ask “What are you trying to do?” Log each additional hint. Stop on frustration or request.
- Use separate labeled, validator-checked saves for the first success, dry day 6 and a wet peak if a full playthrough is too long. Ask “Where would you live, and why?”, “What will happen after rest?” and “What could you try now?” Ask for a retelling and offer a voluntary extra turn. Separate seeded comprehension from discovering the arc naturally.
- Add a playtest record with build SHA, device, fresh/seeded, task, elapsed time, action, expected result, actual result, help level, short anonymous quote, blocker and packet ID. Compare counts with denominators. Two independent stalls at the same step trigger a redesign trial. Any lost save blocks release. If most players choose one home, ask why before rebalancing. Report unobserved branches honestly.

### V2 · P1 · Browser, device and release checks · repeat each wave · #1 #15 #17–22

- Maintain legal fixtures for new game, rejected save, first mixed load, sealed family dam survey, dug east cut, moved household, full pile capacity, crowded map, wet peak and recovery. Build and serve the static release. Automate the keyboard route and collect page errors on both available renderers. Inject a drawing fault and verify actual storage, not just the message.
- On the affected iPad Safari test portrait, landscape, split view, toolbars, rotation, touch scroll, simultaneous movement and camera, focus return, zoom, background/restore and reduced motion. Check terrain flash, elevated supplies, mud stripes, thresholds, lodge approach and survey. Repeat the Edge day-5 report with a copy of the affected save if available. Never commit personal saves.
- Record each case as pass, fail or untested with build, device, OS, browser and renderer. Require no data loss, unrecoverable position, unreachable essential action or contradictory safety guidance. Revert the responsible change on a regression. Leave native and comprehension gates open when unavailable. A green build covers only its executed checks.

## Handoff and scope

Start at R1. R2 can proceed independently with a separate owner for explore-app.mjs. Merge R2 before integrating R3 in that file. G3 route instrumentation can begin earlier on the baseline. Run P1 before adding persistent story state and repeat after integration. V1 and V2 may continue independently of unblocked code work. If evidence conflicts with a proposed story line or mechanic, record the observation and change the proposal.

For each packet append a row below. Use proposed, in progress, implemented, validation open, accepted or superseded. Cite replacements and evidence. Leave unstarted packets in the wave table above.

|ID|Status|Commit / PR|Automated evidence|Browser / player evidence|Remaining risk and next step|
|---|---|---|---|---|---|
|Review|Proposed|0fcbe11 baseline|32 targeted tests plus temporary probes|None in this review|Historical baseline|
|R1–R6|Implemented / validation open|[#31](https://github.com/jschell/beaverbrook/pull/31)|212 tests and build|Browser unavailable; player open|See reliability record|
|G1|Implemented / validation open|[#32](https://github.com/jschell/beaverbrook/pull/32)|Action descriptors and VM confirmation/input tests|Untested|Physical controls and accessibility|
|V1 baseline|Scripted baseline and protocol; validation open|4638020 baseline|Fixed input first-trip replay, CPU baseline|No participants|Run pinned baseline and revised trials|
|G2|Implemented / validation open|[#32](https://github.com/jschell/beaverbrook/pull/32)|First trip, skip, reload tests|Untested|Fresh-player discovery|
|S1|Implemented / validation open|[#32](https://github.com/jschell/beaverbrook/pull/32)|Story transition and legacy validation tests|Untested|Comprehension|
|S2|Implemented / validation open|[#32](https://github.com/jschell/beaverbrook/pull/32)|Intent choice and reload tests|Untested|Observe choices and why|

|G3|Partial / validation open|Phase 2|Fixed-step matched and nearest-source route replays; settlement card; actual trip feedback|Untested|Construction travel and material break-even, route balancing|
|G4|Trial only / validation open|Phase 2|Opt-in geometry and real movement tests; local solver-change highlight|Untested|Keep collision off; verify routes, save recovery, bank/notch guidance and flash|
|G5|Implemented / validation open|Phase 2|Unknown/remembered/observed policy; map selection and pin; arrival feedback; preview tests|Untested|Confirm comprehension and device accessibility|
|S3|Implemented core / validation open|Phase 2|Three home-specific qualifying beats; actual cargo return facts; safe legacy behavior|Untested|Player comprehension, physical scenes; cosmetic heron deferred|

The current chapter is the boundary. Defer colony management, generative terrain, autonomous family members, new resource sinks, wildlife simulation and major art replacement until players can explain a home choice and recover from a setback. Keep the existing research and expansion issues open.
