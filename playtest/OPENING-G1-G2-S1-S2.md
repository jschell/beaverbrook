# Willow Cove phase 1 — action clarity and the first household choice

2027-01-01 · [Plan](../docs/design/creekside-gameplay-story-plan.md) · baseline [4638020](https://github.com/jschell/beaverbrook/tree/4638020ee2cf196f825f426dc2ab2516e517cc2d). Implemented, device and participant validation open.

| Packet | Implementation and evidence |
|---|---|
| G1 | One shared action descriptor for options, primary action and execution. It describes target, effort, cargo and day consequence; stale descriptors are rejected. Cancel-first confirmation for moving, felling, digging and opening/removing structures. Ordinary delivery remains direct. Keyboard repeat and blur guards prevent unintended execution; the collapsed goal retains urgent water information. Rules and VM tests cover target changes, confirmation, cancel/blur, repeat and single-press delivery. |
| V1 baseline | [Protocol and record template](V1-BASELINE.md) plus deterministic `scripts/v1-first-trip.mjs` run on pinned R1–R6 and revised rules. The first delivery and rest observations matched exactly. No child participants or discovery times measured. |
| G2 | One optional Show me cue, actual first-trip food, cargo and rest objective; target is based on known/current or remembered stock. Completion needs actual food delivery then rest; explicit skip persists. Full paws, dropped cargo, empty sources, early rest and legacy saves remain recoverable. VM test walks from the opening to willow and home using key input. |
| S1 | Separate pure bounded story record, speaker/beat table, optional adult opening, kit food and shallow-route reactions and adult improved-route reaction. Safety scenes take priority. Legacy saves suppress unverified prior beats; no prose is stored. |
| S2 | First low-water account names the witnessed access and asks where to live. Keep this home, look near food, follow deep water or decide later; selection is advisory, not relocation or a construction action. Home can change intent after dismissal or reload. Known targets are reflected on map; unknown sites use clues only. Test intent change without resources/day/occupancy changes. |

## Benchmarks before and after story state

`node scripts/benchmark-creek.mjs 2` ran on Linux x64 Node 24.24.0. 600 ticks per seed/run, with 400 movement samples, map calculations in the second segment and a final planning/idle interval. The comparison is a CPU-only sample, not a rendering benchmark; other processes were active, so do not infer a performance gain. No optimization or performance gate is closed.

| Seed | Before bytes | After bytes | Before move median / p95 (ms) | After move median / p95 (ms) |
|---|---:|---:|---:|---:|
| Opening | 16946 | 17017 | 0.776 / 3.622 | 0.856 / 8.512 |
| Partial | 20555 | 20626 | 0.965 / 4.593 | 0.866 / 2.916 |
| 2304 records | 75760 | 75831 | 4.944 / 11.952 | 4.618 / 9.193 |

## Remaining validation

- Run npm test and npm run build. Native Chromium executable is missing from this environment; no browser or native renderer, touch, layout, focus, reduced-motion or accessibility pass is claimed. The VM checks control logic, not DOM focus behavior or device constraints.
- Repeat G1 in 375×667, 667×375 and 1024×560 viewports, with physical keyboards and touch, overlapping local actions, held Enter, focus return, modal blur, long text and reduced motion; verify no clipped controls, accidental effort/day loss or save loss.
- Use V1 protocol with 3–5 consenting players per round; first-trip target is one self-directed delivery within five minutes, not a timed tutorial. Verify story dialogue, each home intent and whether players can explain a choice. No biological fidelity, fun or child comprehension claim.
- Opening uses Adult/Kit labels rather than an unconfirmed name. An unverified high-water mark is not described. No new terrain, economy, mandatory quest, telemetry or new save key. Next G3–G5 and S3.
