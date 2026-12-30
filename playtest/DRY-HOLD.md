# Dry-cycle hold

2026-12-29 · [#26](https://github.com/jschell/beaverbrook/issues/26), engagement roadmap [phase 2](../docs/design/engagement-roadmap.md), after the [high-water pulse](FLOOD-PULSE.md).

Status: implemented in rules, HUD text and one card. Rules for water, food and effort are unchanged.

## What it is

- **Decision:** carry reserve food and a swimmable way home through the three low-water days (days 4–6 of the [8-day weather cycle](FLOOD-PULSE.md)).
- **Consequence:** a hold is three consecutive low-water nights, each fed (2 eaten) with food still left, behind a swimmable entrance at one home. The run is counted in `journey.dryRun` and shown in the forecast line: “Night 2 of 3 held at this home.”
- **Outcome:** on the morning after the third night, `journey.holds[home]` records `{first, last, count}` and the family sees the card “A home through the dry spell” the first time a given home holds. Later holds at the same home are feedback only (“held through the dry spell again”).
- **Recovery:** a failed night (shortage, or a shallow way home) resets the run to zero inside the window; an unfinished run lapses when the window closes; the next cycle starts empty. The existing one-night outcome (“A home through low water”) is unaffected and still fires on the first fed low-water night.

A hold always lands on the pulse rise day, so on that morning the hold message takes precedence over the “creek is rising” message; the rise is still announced in the forecast and by the flood HUD.

## Two legal ways, witnessed

Both are replayed through the rules from a fresh creek:

1. **The lodge:** dig the lodge entrance (3 effort on day 1), store food, rest through days 4–6 with a reserve. Hold on day 7 at the lodge.
2. **The dug bend den:** found the den on day 1 (dig, build, pack, move in), store food at the shelter, rest through the window. Hold on day 7 at the den.

The two end at different homes with different entrance work (`entrance` vs `sites.bend.dug`). Only after both witnesses exist is the hold described as having two solutions.

## Verification and limits

162 tests and build pass on Node 24.24.0 (CI uses 22); 4 tests are new in `tests/dry-hold.test.mjs`, with one app test and one founding-test assertion added. They cover: the three-night count and the forecast line; both witnessed ways; a shallow first night resetting the run; the lapse at the window close; a pulse night not counting; a home change inside a window (possible only when the earlier move belongs to the previous cycle); the retry on the next cycle; the repeat hold updating the same record; validation of `dryRun` and `holds`; and saves from before this record loading with empty fields.

Writing these tests exposed a pre-existing defect from the founding arc: the move cooldown message read `s.movedDay` instead of `s.founding.movedDay`, so “They can move again in … days” always said **NaN days**. Fixed; the founding test now asserts the stated wait matches the day the move becomes legal.

The headless Edge check gained a dry-hold section driven by real clicks from validator-checked seeded saves: the run in the forecast, the card on the third night, the saved record, and a repeat hold without a card. It passed with 0 failures on the WebGL and the compatibility renderer.

**Known weakness, recorded rather than resolved:** low water is a constant 0.25 below normal on days 4–6, so the three nights test the same condition. Holding enough food and resting three times satisfies it. Nothing here is evidence that players find the repeat meaningful (#7, #12), and no player has seen the card.
