# Urgent-water visibility, twelve-word copy and review fixes

2026-12-30 · follow-up to the four-agent review, after [module identity](MODULE-IDENTITY.md). Affects [#23](https://github.com/jschell/beaverbrook/issues/23) (HUD), [#25](https://github.com/jschell/beaverbrook/issues/25) (flood telegraph), [#27](https://github.com/jschell/beaverbrook/issues/27) (family scenes) and [#28](https://github.com/jschell/beaverbrook/issues/28) (remembered map).

Status: implemented. Rules for water, supplies, effort and the journey are unchanged; only presentation and copy changed, plus four behavior fixes listed below.

## The pulse must survive a collapsed panel

The review found the phase-6 telegraph hidden on every typical iPad viewport: the home panel starts collapsed (`max-width: 950px, max-height: 720px`), the forecast lives inside it, and the wet-chamber line sits behind a second collapsed disclosure. The only always-visible cue was the day chip, on the rise day itself.

- `urgentWater(s)` in `flood-rules.mjs` returns one short clause — “High water rises tomorrow”, “High water peaks tomorrow/today”, or “Chamber wet today” — and the goal line in the home panel summary appends it (` · High water peaks tomorrow`). The summary stays visible when the panel is collapsed, so the warning no longer depends on the player opening anything. The panel body goal mirrors the summary.
- When the chamber is wet, the “Supplies and river notes” disclosure opens itself once; it is not forced closed again. A wet morning also arrives with the existing HUD line, the wet-chamber scene and the family indicator.

## Twelve words or fewer, now with a test

The project's own copy rule (phase 0.5) was test-enforced only for family-scene text; the review found it violated in the site card (14–29-word sentences with unanchored decimals), the menu note (16 and 28 words), the map legend, the survey legend, the planner intro and about fifteen more strings, plus player-facing adult words (“provisional”, “finite”, “hatched” as the only description).

- `tests/copy.test.mjs` sweeps the copy the pure rules emit (forecasts, hints, feedback, family outlook, option labels and disabled reasons, site cards at every stage, map legend variants, arrival notes, survey summaries, dam-work prompts) and the static page text of `explore.html`, and fails on any sentence longer than twelve words. Word counting ignores symbols (the ○ icon, ·, →).
- The site card now states its guess in words (“A low dam keeps it swimmable now. At low water it goes too shallow. A medium dam holds all cycle.”) with material costs, leaving depths to the detail line, which pairs every number with a verdict (“Entrance depth 1.20, deep enough to swim now.”). The options line is short sentences instead of one semicolon chain. The menu note, family notes, planner intro, survey and map legends, and the remaining long strings were reworded to the rule.

## Behavior fixes from the review

1. **`wait` scenes no longer strand the adult underwater.** The record claimed “`highBank` and `wait` keep the adult out of the water behind the home”, but the code only suppressed swimming; at a flooded den the adult stood on the bed in 1.17 units of water. Both cues now place the adult and the kit behind the home, matching the record.
2. **The map legend no longer states a dry record's age as the hatched water's.** Stale wet and dry cells are tracked separately; the hatched sentence reports the wet ages, the dry sentence the overall span.
3. **An arrival note is never lost to a coincident discovery or first-swim message**, and a place discovered moments after a note no longer replaces it: the note takes precedence, and the generic discovery line is held back for four seconds.
4. **Pausing no longer burns timed text.** Nothing checks message or scene expiry while the menu is open, and resuming shifts both deadlines by the paused duration, so a pause longer than a scene's life leaves the scene its remaining seconds.
5. Small honesty fixes: a known place with no record says “not seen yet” instead of showing live state as “seen today” (damaged records, pre-construction mud banks); `waterSeen` no longer throws on pre-knowledge v1 states; channel map labels move further below their markers.

## Verification and limits

188 tests and build pass on Node 24.24.0 (CI Node 22); 4 new: 2 in `tests/copy.test.mjs` (the copy sweep and the page sweep), 1 in `tests/knowledge.test.mjs` (wet-age legend and unknown places), 1 in `tests/explore-app.test.mjs` (goal-line clause and disclosure auto-open); the scene test asserts the `wait` placement on the flooded peak day. The headless Edge check passed all sections on both renderers, including a new check that a 13.5-second pause leaves a scene 10.2 of its 12 seconds.

Limits: the goal-line clause is a summary, not the full forecast — the sentences and the decision detail still live in the panels. The copy sweep covers pure-module strings and static page text; strings built inside `explore-app.mjs` (moment cards, nearby detail) are covered only by their existing assertions. No player has read any of this (#7); reading ease is not claimed, only sentence length and vocabulary.
