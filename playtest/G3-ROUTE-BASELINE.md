# G3 route baseline

2027-01-01 · Local deterministic route replay against the stabilized R1–R6 rules. This is automated rule evidence, not a player or device study. Source: [`v1-baseline-routes.mjs`](../scripts/v1-baseline-routes.mjs), baseline replay [`V1-ROUTE-BASELINE.json`](V1-ROUTE-BASELINE.json), optional crossing trial [`G3-ROUTE-CROSSING-TRIAL.json`](G3-ROUTE-CROSSING-TRIAL.json), regression coverage [`v1-baseline-routes.test.mjs`](../tests/v1-baseline-routes.test.mjs).

## Method

- Reproduce with `node scripts/v1-baseline-routes.mjs`; verify with `node --test tests/v1-baseline-routes.test.mjs`.
- Every measured walk uses `habitatMove` at a fixed 0.05-second step. No movement is teleported. The trace uses `habitatAction` to fell a source, walk to a generated mixed pile, pick it up, return, deliver to the occupied home, then rest. It records simulation steps, step-time, walking/wading distance, swimming distance, laden distance, effort, home depth/protection, peak clearance, stock, food and remaining mud.
- Each comparison begins from an explicit completed-home fixture. Fixtures are checked with `loadHabitat`. The lodge entrance is seeded as improved; both meadow cases use `makeDamPlan` and `previewDam` for the authored dam and reconcile harvested/used material ledgers; the bend's dig and finished shelter are seeded. These isolate recurring routes and do not replay the construction journey. The dam forecast's physical preview feeds the movement/water rules.
- Three weather snapshots are compared: day 1 normal, day 4 low and day 8 high-water peak. Each source starts at its authored full stock. Felling is the real action and exhausts the patch; only one mixed pile is collected and delivered. One rest is a real action. It consumes two food, so the same delivery yields food 7 before rest and 5 after rest.
- The matched route is lodge / low-meadow / medium-meadow / dug bend to alder. Closest stocked source is lodge to willow, meadow to alder, bend to aspen. The matched alder route keeps source position and starting source stock equal across all four homes.

## Results

Round-trip distance units and measured movement time are simulation travel only. Action effort is listed separately; `walk/wade` includes wading recorded by the movement rules.

| Home / route | Day 1 normal | Day 4 low | Day 8 peak | Material setup |
|---|---:|---:|---:|---|
| Improved lodge → alder → lodge | 33.95 / 20.05 s | 33.96 / 19.65 s | 33.96 / 19.85 s | Entrance: 3 effort, 0 wood, 0 mud |
| Meadow low dam → alder → meadow | 25.24 / 12.95 s | 25.16 / 13.40 s | 25.13 / 12.75 s | Dam forecast: 10 wood, 8 mud, 10 effort; plus shelter 4 wood, 2 mud, 2 effort |
| Meadow medium dam → alder → meadow | 25.23 / 12.65 s | 25.26 / 13.00 s | 25.13 / 12.75 s | Dam forecast: 13 wood, 8 mud, 20 effort; plus shelter 4 wood, 2 mud, 2 effort |
| Dug bend → alder → bend | 62.06 / 33.30 s | 62.05 / 33.90 s | 62.03 / 32.65 s | Dig: 3 effort, 0 wood, 0 mud; plus shelter 4 wood, 2 mud, 2 effort |
| Closest source: lodge → willow → lodge | 6.74 / 3.85 s | 6.74 / 3.85 s | 6.74 / 3.85 s | Same improved lodge fixture |
| Closest source: bend → aspen → bend | 40.25 / 23.50 s | 40.29 / 23.00 s | 40.26 / 21.95 s | Same dug bend fixture |

Time cells are `distance / movement seconds`. The route-specific matched alder replay shows a shorter meadow trip than the improved lodge (about 8.7 distance units and 5.2 seconds of movement), while the bend trip is much longer. The closest-source cases show the lodge's nearby willow trip is short and the bend's nearest aspen trip is shorter than its alder trip. Meadow's nearest stocked patch is alder in this authored layout. These findings support only those witnessed source/route comparisons; they do not establish a general settlement advantage or a player-perceived benefit.

All 21 traces completed and validated after delivery/rest. At low water, the low meadow dam entrance was not swimmable (0.085 depth); the medium meadow entrance was (0.365). The day-1 meadow entrances were swimmable (0.335 low / 0.615 medium); both were swimmable at the peak (1.155). The lodge and dug bend remained swimmable in all three snapshots. At the peak, the seeded meadow and bend chambers were wet; the lodge chamber stayed dry. The route replay does not establish chamber safety for either meadow dam. Every trace depleted its selected source from full stock to zero by felling. Total mud within reach after the trip was 52 at lodge, 42 at meadow and 50 at bend (banks, local stores and held mud combined). One mixed load was delivered in each trace (food 7 pre-rest, 5 after rest); felling effort was 3.

### Separate G4 crossing probe

The optional trial matrix (`node scripts/v1-baseline-routes.mjs --crossing-trial`) completed all 21 food trips at days 1, 4 and 8. Those paths did not require crossing the packed dam directly; this does not certify construction or work routes.

The JSON includes a distinct seed at `(0, -4)` with a target at `(0, -1.5)`, directly across the completed authored meadow dam line. With movement rules as shipped, both low and medium dam probes cross in 16 fixed steps. With the optional `habitatMove(..., {crossingTrial:true})` flag, both stop after 4 steps at `z=-3.44`; the resulting save still validates. This is one geometry probe with a supplied start, not a player route or full return-path certification. The crossing trial remains opt-in and must stay off unless the full G4 route matrix passes.

The separately regenerated optional JSON has 21/21 fixed-step food-route traces complete on day 1, day 4 and peak day 8. Distances match the baseline to displayed precision apart from small movement-mode differences on the closest-source route; the route set stays on already available bank paths. The direct crossing probe is the result that differs: baseline reaches within 0.48 units of the far target, the trial stops at the barrier. This does not show that a player can cross a packed segment by a safe gap or bank end.

## Limits and disposition

- Distances and movement seconds are deterministic game-unit evidence, not real-world time or player effort. Action animation, UI, construction trips, travel for setup, regrowth, repeated harvesting, carrying multiple loads and rest-day progression are outside the measured route total.
- The low/medium meadow dam uses the actual authored plan preview and a validator-checked ledger fixture, but construction work is not performed through the action path in this script. The completed shelter is also seeded. Its separate one-time cost is included (4 wood, 2 mud, 2 effort); the bend also includes the shelter cost in addition to its 3-effort dig. Existing founding tests separately witness legal construction paths; those do not provide a route-time break-even here.
- Time break-even trip count is **not computed** because one-time construction travel was not measured. Material break-even is **not computed** because repeated harvest/regrowth costs are not modeled. Do not infer a resource efficiency claim from route distance.
- Player validation, device validation, comprehension, enjoyment and biological fidelity remain untested. Keep balance open. No speculative path/resource change follows from this baseline alone.
