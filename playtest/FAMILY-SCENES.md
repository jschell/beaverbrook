# Authored family scenes

2026-12-30 · [#27](https://github.com/jschell/beaverbrook/issues/27), engagement roadmap [phase 3](../docs/design/engagement-roadmap.md), after the [dry-cycle hold](DRY-HOLD.md).

Status: implemented as a pure table, one HUD line and a short motion. Rules for water, food, effort and the journey are unchanged; a scene changes no state.

## What it is

- **Decision:** none new. A scene comments on a change the rules already recorded.
- **Consequence:** after an action, the first matching row of a fixed table picks at most one scene. Each scene has an icon, a text of sentences no longer than 12 words, and a motion cue. The line appears in the HUD under the hint panel for 12 seconds. It never replaces the family and home indicators, which keep reporting the rule.
- **Recovery:** not applicable.

## The table

The first match wins, so the order is the priority: relief, the chamber, a move, hunger, supper, the way home.

| Priority | Scene | Fires when | Icon and text | Motion cue |
|---|---|---|---|---|
| 1 | `relief` | food is stored while the family had fewer than 2 food | ✦ Supper is back. The family eats, and the kit trots after you for a while. | `follow` |
| 2 | `wetChamber` | the occupied chamber becomes wet (a rest into the peak day at an unraised shelter, or a move into one) | ! Water reached the chamber. The family waits on the high bank until it falls. | `highBank` |
| 3 | `dryChamber` | the occupied chamber is no longer wet | ✦ The chamber is dry again. The family swims off the high bank. | `swim` |
| 4 | `newHome` | the family moves into a shelter | ⌂ The family explores the home it just moved to. The kit sniffs every corner. | `explore` |
| 5 | `shortage` | a rest with fewer than 2 food | !! The family went hungry last night. They need food before the next rest. | `wait` |
| 6 | `worry` | a rest spends the pile from 2 or more to fewer than 2 without a shortage | ! The food pile is low. The kit waits beside it. Bring supper home before you rest. | `wait` |
| 7 | `supper` | food is stored while the family was not hungry | ✦ Food is home. The kit eats, then trots after you for a while. | `follow` |
| 8 | `wayHome` | the way home becomes deep enough to swim | ✦ The way home is deep enough to swim. The adult swims a happy loop. | `swim` |

The motion cues are small authored movements of the existing adult and kit: `follow` places the kit at the player's right hand for the scene, afloat in deep water and facing the player's heading while moving; `explore` circles the kit around the shelter, clear of its shell; `highBank` and `wait` keep the adult out of the water behind the home; `swim` sends the adult on a longer loop along the approach. Under `prefers-reduced-motion` no cue is acted on and the family clock stays still; the text still shows. The placement lab shows no scenes.

## Verification and limits

171 tests and build pass on Node 24.24.0 (CI uses 22); 9 are new: 4 in `tests/family-scenes.test.mjs`, 3 in `tests/explore-scene.test.mjs` and 2 in `tests/explore-app.test.mjs`.

- **Every scene is reached by an action the rules accept.** From a fresh creek: browse then store (`supper`); three rests (`worry`); a fourth rest (`shortage`); browse then store (`relief`); deepen the entrance (`wayHome`); dig, deliver, build, pack and move in (`newHome`). From validator-checked dens: a rest from day 7 into the peak (`wetChamber`) and a rest from the peak (`dryChamber`). No row is tested against a hand-made transition.
- **First match wins:** a peak-day rest that also runs short reports the chamber; a store that both relieves and feeds reports relief.
- **Quiet actions:** browse, prune, take wood, gather mud and set down raise no scene, and asking for a scene changes no state.
- **Scene:** the kit beside a player far from home, afloat in deep water, facing a moving player's heading; reduced motion keeps kit and adult in place under every cue; `explore` stays outside the shelter shell and faces its direction of travel; the chamber cues keep the family on the bank of the flooded approach.
- **App:** the line shows with its icon while the indicators still report the rule; Start fresh clears it; the placement lab shows none.

The headless Edge check gained a family-scenes section driven by real clicks from validator-checked seeded saves: a hungry family, a store, the relief line beside the food and safety indicators, the line fitting the HUD lane at 768×900 with the home panel collapsed, expiry at 11.8 seconds, and the wet-chamber line beside its indicator. It passed with 0 failures on the WebGL and the compatibility renderer.

**Limits.** Authored responses only; this is not family AI, autonomy or worker behavior. On the peak day the flood covers the flat banks around both homes, so “the high bank” is a fiction: the family is drawn wading there, as the player is. The kit snaps to the player's side rather than finding a path. The scene line shifts the hint lane while it shows. No player has seen a scene, and nothing here is evidence that a child notices or values them (#7).

> Follow-up 2026-12-30 ([record](URGENT-WATER-AND-COPY.md)): the `wait` cue now places the adult and the kit behind the home like `highBank`, fixing the recorded-but-broken “out of the water behind the home” behavior at flooded dens, and a pause no longer consumes the 12-second life of the scene line. The kit waits with the adult, not beside a food pile, which is not drawn.
