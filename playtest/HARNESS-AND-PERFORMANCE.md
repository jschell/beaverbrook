# A testable frame loop and quieter hot paths

2026-12-31 · engineering follow-up from the four-agent review, after [urgent-water visibility and the copy rule](URGENT-WATER-AND-COPY.md). No gameplay, rules, copy or save behavior changed.

## What it is

1. **The frame loop runs under `npm test`.** The vm harness in `tests/explore-app.test.mjs` now captures `requestAnimationFrame`, drives a fake clock, dispatches key events and counts localStorage writes. `frame()` — movement, the arrival note, the save throttle, scene and message expiry — is no longer browser-only: one test walks a seeded beaver into the remembered meadow through real frames and asserts the note, the saves and that an unchanged creek is never rewritten; another expires the scene line and the message on the clock.
2. **A guard test names the import-spread footgun.** Every identifier `explore-app.mjs` imports is checked against the same context object the harness builds. Forgetting to spread a new module into the context now fails with the missing name, instead of a cryptic `ReferenceError` or a browser-only failure.
3. **Whole-map knowledge views are memoized per state object** — `knownWater`, `knownWet` and `knowledgeSummary` in `knowledge-rules.mjs`. The rules clone state on every move and action, so object identity is the revision; the planner's refresh had recomputed the same summary up to three times, the map once per open. The memo's contract is stated in the module: a state's knowledge or explored fields must not be mutated in place (the one test that did was rewritten to build a new state).
4. **Typing dam coordinates debounces the full planner refresh** (120 ms trailing). A refresh runs the preview water solver, the survey drawing and the counts — tens of milliseconds — and per-keystroke refresh made coordinate typing drag. Canvas clicks still refresh immediately; closing the planner cancels a pending refresh.
5. **`persist()` only writes a changed state.** The two-second tick had re-serialized and rewritten up to ~75 KB to localStorage even while paused and unchanged (~2 MB/min on a fully explored creek); state identity now marks dirt.
6. **CI actions moved off the retired Node 20 runtime:** `checkout@v5`, `setup-node@v5`, `upload-pages-artifact@v4` (`deploy-pages@v4` stays). The check job exercises the bumps on the next push; the Pages deploy must be watched then.

## Verification and limits

192 tests and build pass on Node 24.24.0 (CI Node 22); three new tests (import guard, frame-driven walk and expiries, planner debounce) and the rewritten memo-compatible legend test. The headless Edge check passed every section on both the WebGL and compatibility renderers. One transient build failure (exit 1, clean on an immediate retry) occurred during this session while `dist/` was being rewritten on the OneDrive-synced worktree; not reproduced in three consecutive runs, and recorded as an environment artifact rather than a code defect.

**Limits and debt.** The largest recurring cost remains: `habitatMove` structuredClones the whole state — knowledge records included — on every movement step, ~1.9 ms on this machine for a fully explored creek (0.6 ms before the stale-map slice). Fixing it means a rules-core change, for example copy-on-write knowledge records, and it is tracked as debt in the register rather than fixed here. The memo would serve a stale view for a state mutated in place; the rules clone instead, and the module states the contract. The debounce delays the planner's response to typing by 120 ms. No device or player evidence is claimed.
