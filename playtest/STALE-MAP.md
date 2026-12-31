# Remembered conditions on the map

2026-12-30 · [#28](https://github.com/jschell/beaverbrook/issues/28), engagement roadmap [phase 5](../docs/design/engagement-roadmap.md), a bounded slice of [#9](https://github.com/jschell/beaverbrook/issues/9), after [authored family scenes](FAMILY-SCENES.md).

Status: implemented as a pure record of what the player has seen, read by the map, the dam planner and one hint. Rules for water, supplies, effort and the journey are unchanged.

## What it is

- **Decision:** whether to revisit a remembered place before relying on it.
- **Consequence:** each explored cell keeps the water level last seen there, and each known supply place its stock, with the game day and a water counter at the time. On the map, nearby ground (within 7 units) shows the creek as it is now. Remembered ground shows the water last seen; where that may have changed it is hatched, and the legend says “○ Hatched water is remembered: seen 3 days ago, and it may have changed.” Markers carry the stock or swimmability last seen, with the same icon and words. The dam planner compares its target with the remembered water and names that baseline (“… against water last seen 3 days ago”); its survey draws the shoreline as last seen. The nudge points at a remembered cut seen before the creek rose or fell.
- **Recovery:** arriving on foot refreshes the record and, when the water or stock differs from the stale memory, says so once (“The way into the Meadow bank is shallower than you remembered. The family cannot swim in yet. Hold more water with a dam.”). The actions offered there are the ones the real state allows.

## The clock

Nothing ages while the player stands still. A record is stamped with the game day and with a water counter that advances only on a rest or a water-changing action (digging a cut or an entrance, building, packing, notching or removing a section). A record is stale when its day is older or the counter has moved since: the same day is “seen earlier today”, an older day is “seen N days ago”. Stock is compared by day alone, because growth changes only on a rest.

## Verification and limits

182 tests and build pass on Node 24.24.0 (CI uses 22); 11 are new: 10 in `tests/knowledge.test.mjs` and 1 in `tests/explore-app.test.mjs`; the survey test follows the renamed last-seen shoreline.

- **Changed keys for movement:** walking east changes only cells inside the new sight and outside the old; cells still in sight and supplies out of reach are untouched; observing again changes nothing.
- **Standing still:** no input, or zero time, leaves the records, the summary and the legend identical.
- **Rest and digging age records; browsing does not.**
- **The map keeps the water last seen:** on the peak day, ground remembered dry on day 1 stays dry on the map while the creek is actually over it (more than 20 cells), the remembered shoreline differs from the current one, and arriving refreshes the record.
- **Previews read the same view:** with a low dam finished on day 1, the target preview reports change against the remembered meadow way in (remembered swimmable, now too shallow) although the world has not moved since the dam was built; the same preview computed against the world differs.
- **Arrival:** the meadow way in is named once; an unchanged cut is silent; more growth is named; a rest is not an arrival.
- **Saves:** a save without records is remembered as seen now; damaged entries are dropped instead of rejecting the save; the placement lab stays fully live.

The headless Edge check gained a remembered-conditions section: the day-4 map legend, the nudge, the planner note and survey text through real clicks, and a walk into the meadow that names the change. It passed with 0 failures on the WebGL and the compatibility renderer.

**Limits.** A presentation of knowledge, not a simulation boundary: there is no line-of-sight occlusion, and the family, food and home indicators stay live, so no safety clue is gated. Observation uses the 7-unit exploration radius while the 3D view draws current water within 20 units, so a player can sometimes see water the map still remembers. Nothing depletes a remembered supply except the player, so “less than you remembered” is tested only with a hand-made record. The records are copied with every movement step: 1.4 ms against 0.6 ms before, for a fully explored creek under Node on this machine (not a device claim). No player has seen the stamps (#7).

> Follow-up 2026-12-30 ([record](URGENT-WATER-AND-COPY.md)): the hatched-water legend now reports the ages of the wet records it draws, not those of dry ones; an arrival note takes precedence over a coincident discovery message; a known place with no record says “not seen yet” instead of showing live state; and the planner note words its baseline as “Baseline: water last seen N days ago.” No rules changed.
