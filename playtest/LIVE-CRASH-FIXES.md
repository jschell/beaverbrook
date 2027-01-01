# Live-play crash fixes

2026-12-31 · the first defect report from live play, after [the testable frame loop](HARNESS-AND-PERFORMANCE.md). Affects [#24](https://github.com/jschell/beaverbrook/issues/24) (meadow site card) and [#22](https://github.com/jschell/beaverbrook/issues/22) (survey view).

Status: implemented. Rules for water, supplies, effort and the journey are unchanged; the two crashes are fixed, the render loop can no longer be killed by one exception, and four latent dereferences of the same class are guarded.

## What happened

A player on desktop Edge reached day 5 and the game froze with no content showing. The console showed `TypeError: Cannot read properties of null (reading 'wood')` at `founding-rules.mjs:62`, thrown from `updateHud` at boot (`explore-app.mjs:276`) — before `requestAnimationFrame` ever started. Because `frame()` re-registers itself as its last statement, the same throw from the frame-throttled `updateHud` had killed the loop mid-play first; the reload then froze at boot. The player's save was intact throughout (`persist()` had run before the crash), and it resumes normally on the fixed build.

## The two crashes

1. **The meadow card (latent since the founding slice, 2026-12-29).** `siteForecast` sets an entry to `null` whenever `makeDamPlan` rejects the authored meadow dam; the site card dereferenced `forecast[1].wood` (and three siblings). The trigger is ordinary founding play: dig the east/aspen cut once, and its bed blends under the meadow dam's east endpoint (4,−3), dropping it from 0.95 to 0.01 — below the 0.25 firm-bank check — so both dam targets stop planning. The card now handles null targets per-dam, and when neither plans it says so in words: “I cannot plan the usual dam here now. The nearby bank has been dug lower. A dam of your own may still work.” The shelter options never depended on the forecast, so the meadow arc still works; the west cut and the bend site are unaffected.
2. **The survey crest (regression from the stale-map commit `2056fbd`, 2026-12-30).** That rewrite left `CRESTS[s.dam]` with `s` a free variable; the previous line read `CRESTS[state.dam]`. It threw `ReferenceError` whenever the family dam was sealed (dam ≥ 1) and the survey was drawn, breaking the survey layer and everything the planner draws after it. Every test caller used dam=0 — a coverage gap that let it ship. Fixed to `CRESTS[state.dam]`.

## The render loop can no longer freeze from one throw

`frame()` now runs its body (`drawFrame`) inside try/catch and re-registers itself outside it; the boot `updateHud()` is guarded the same way. A fault is reported on a visible `#error-state` line in the footer (`role="alert"`, the error text in its tooltip, the stack in the console): “Something stopped drawing. The game keeps running. Your creek keeps saving.” Previously one uncaught exception meant a silent permanent freeze with no diagnostic — unacceptable during a playtest.

## Latent dereferences of the same class, now guarded

- `s.founding?.sites?.bend.dug` in `explore-rules.mjs` (twice) and `explore-scene.mjs` — would boot-freeze if the founding schema ever changed; now `?.dug`.
- `s.placedDam?.sections[0].a` / `.at(-1).b` in `dam-planner.mjs` — now `?.`.
- `sectionStep(section)` in `updateHud`'s custom-dam detail was unguarded for a non-construction save (safe today only because boot runs `enableConstruction`); it now branches on `state.construction`.
- The old-water-band visibility in the scene disagreed with the family check about a missing `journey`; both now require it.

## Verification and limits

197 tests and build pass on Node 24.24.0 (CI Node 22); 5 new: the meadow regression (dig the east cut, forecast all-null, degraded card, west-cut and bend controls, reload survival); the sealed-dam survey (crest 0.40 at dam 1, 0.68 at dam 2); the planner survey with a real sealed family dam (prune, deliver, build, gather mud, pack); an app-harness test where a deliberately throwing scene proves the loop keeps ticking, movement keeps working and the error line appears; and an app boot on the exact previously-crashing save (dug east bank, parked at the meadow). The headless Edge check gained a fourteenth section driving both crashes through the page with real clicks: the degraded meadow card, the sealed-dam survey, zero page errors on both renderers.

**Limits.** The error line is sticky until reload — a transient fault leaves its message up by design, so reports are possible. The loop guard keeps the game running but cannot repair the failed frame's work; a persistently throwing path degrades the HUD until fixed. A three-agent audit of the same defect class found no other live crash sites; the scene and planner layers remain unexecuted by the node harness (their canvas and DOM are stubbed), which is why the empirical sweep and the browser check carry that risk. The player who reported the freeze has not yet confirmed the fix on their save.
