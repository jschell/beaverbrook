# High-water pulse

2026-12-29 · [#25](https://github.com/jschell/beaverbrook/issues/25), engagement roadmap [phase 6](../docs/design/engagement-roadmap.md), built on the [founding arc](FOUNDING-ARC.md) so a second home has something to protect.

Status: implemented in rules, HUD, card text and scene tint. Numbers are authored tuning, not tested balance.

## The weather pattern

`playtest/flow-rules.mjs` defines the day-to-regime function once; every water path, forecast and HUD line reads it.

| Days of the cycle | Regime | Creek baseline, upstream / downstream |
|---|---|---|
| 1–3 | normal | 0.12 / 0 |
| 4–6 | low water | −0.13 / 0 (held levels drop 0.25) |
| 7 | high water, rising | +0.60 |
| 8 | high water, at its peak | +1.10 |
| 9 | normal again | as days 1–3 |

The cycle is now 8 days. Days 1–6 are unchanged from before, so the first-night card, the low-water outcome and the founding kit's ask keep their day arithmetic. The pulse rises in two staged steps on days 7 and 8 and falls overnight. **Staged amplitude only:** the water solver computes no velocity, current, discharge or damage, and nothing here adds them. The scene tints the surface murkier on pulse days as a cue.

The move cooldown, which the 2026-12-28 decision set at one move per 6-day weather cycle, keeps its 6 days (`MOVE_COOLDOWN_DAYS`) and is no longer tied to the weather cycle length. One effect: a family that moved in on any day of days 1–6 may move back to the lodge on day 7, the rise day, which is what makes "move back until it passes" a real strategy. Both consequences — the 8-day cycle and the decoupled cooldown — await the user's confirmation (asked with [#25](https://github.com/jschell/beaverbrook/issues/25)).

## Player decision, consequence and recovery

- **Decision:** before the peak, protect the occupied home — rely on the lodge's high chamber, raise the shelter's chamber (2 wood + 1 mud delivered at the site, 1 effort), or move the family back to the lodge on the rise day.
- **Consequence:** an unraised shelter's chamber is wet on the peak day. The family sleeps on the high bank and that day costs 2 effort; the family mood reads `flooded`. Food stands under more than 0.25 of water already pause regrowth, so the peak night pauses regrowth at every stand.
- **Recovery:** automatic. The water falls the next morning, the chamber dries and the next day starts at 0 effort. Nothing is destroyed and no state is stored; the save needs no new field for it. A founded shelter that stays dry through the peak shows the card “Dry through high water”.

## Rules and representation

- `flowProfile(day)` → `{regime, step, rise, up, down, spill}`. `solveBarrierWater` takes a profile instead of the dry flag: the creek baseline shifts by `up`/`down`, and a finished crest holds only its spill level, so the pulse overtops a dam whose crest is below the raised creek while low water still lowers a held pond.
- The simple pond path (`flexible:false`) shares the profile: its surface is the higher of the crest surface and the shifted creek, and the downstream reach sits at `down`.
- The water cache key carries the regime and step, so day 7, day 8 and the normal days are distinct entries, and day 9 resolves to the same cached creek as day 1.
- `chamberFloor` is an authored floor height: ground + 0.45 for the dug-in lodge (matching the lodge section drawing) and ground + 0.15 for a built shelter dome; a raised chamber adds 0.6. `chamberClearance` compares that floor with the water surface at the home's approach point; `SAFE_CLEARANCE` is 0.10. This shape and the 0.6 and 0.10 constants are ported from First Reach; the floor heights are re-authored for Creekside's banks, where every home stands on the 0.95 bank.
- `floodStatus(s)` derives `flooded`, the clearances today and at the coming peak, and the days until the peak and the next normal morning. `floodForecast` returns the plain-words window on days 5–8 and null otherwise.
- `siteRaise` raises a finished shelter's chamber from its local deposits; `raised` is validated with the shelter (0 or 1, only on a finished shelter, absent on old saves).
- Pulse days never witness `completedDay` or `firstNight`: the depth on those days comes from the flood, not from the player's creek.
- The bend den moved from (7.5, 11) to (8.5, 11.5) and its dig blend narrowed to 1.4 so the den keeps its bank height; before, the wide dig lowered the den's own ground to 0.30 and the dome floated above the terrain.

## Verification

157 tests and build pass on Node 24.24.0 (CI uses 22); 9 are new in `tests/flood.test.mjs` and one scene test and one app test were added.

- The regime table for 24 days, the flow names, the next dry/normal/peak day helpers and the three profiles.
- The cache distinguishes day 6, 7 and 8, shares day 1 with day 9, and the water returns to exactly the normal creek; both water paths agree upstream and downstream; a packed crest holds 0.40 in normal flow, 0.15 at low water and is overtopped at the peak.
- Chamber clearance: the lodge stays dry; both shelters flood only at the peak; raising keeps them dry.
- Pulse depth never witnesses, and a real low-water night still does.
- **Two witnessed strategies, replayed through the rules from a den founded on day 1:** raise the chamber on the rise day (wood pruned from a stand, mud from the near bank) and move back to the lodge until the pulse passes, then return on day 13. An unprepared third run recovers with 2 effort on the peak day and nothing lost. The strategies end in different states.
- The announcements on days 5–8, the hints for a shelter family and a lodge family, and the site card's chamber lines.
- The app names the regime in the HUD, explains a wet chamber, wires the Raise button and shows the “Dry through high water” card; the scene tints and widens the surface and returns to the normal color.

The headless Edge check gained a high-water section driven by real clicks from a validator-checked seeded save: the rise day's HUD and forecast, the dry peak day with no card, and the card on the falling day. It passed with 0 failures on the WebGL and the compatibility renderer. It also exposed that the longer site card pushed the local action buttons below the nearby panel's scroll area; `#local-actions` is now sticky at the bottom of that panel so the actions stay reachable.

## Limits

The amplitudes (0.60, 1.10), the floor heights (0.45, 0.15, +0.6) and the 2-effort cost are first guesses. At the peak the whole 0.95 bank stands in 0.15–0.27 of water (wading), which reads as a very large flood; a smaller pulse would need a lower shelter floor to bite. The lodge's margin at the peak is 0.18 against the 0.10 threshold. The "dry through high water" card is only shown for a founded shelter, not for the lodge, where it would fire every cycle for doing nothing. The kit has no flood reaction; there is no sound and no debris or damage. The den's west rim still overhangs the upper slope of its dug hollow. Nothing here is evidence that the pulse is legible or enjoyable for a child (#7); browser evidence is desktop headless only (#15/#17).
