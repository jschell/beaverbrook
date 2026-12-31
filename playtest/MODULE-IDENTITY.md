# Module identity and atomic cache busting

2026-12-30 · maintenance; no tracking issue (a recorded [roadmap weakness](../docs/design/engagement-roadmap.md)). Follows [remembered conditions](STALE-MAP.md).

Status: implemented in `scripts/build.mjs` and the source imports. No gameplay, rules, save or copy behavior changed.

## The problem

Two defects shared one cause — cache-busting query strings hand-edited per module:

1. **Two instances of one module.** `survey-view.mjs`, `explore-scene.mjs` and `lodge-section.mjs` imported `explore-rules.mjs?v=lodge-access-1` while nine other modules imported the plain URL. The browser loaded the rules module twice: two `waterCache` maps, every distinct water state solved twice for the scene and survey, and the roadmap's "harmless while rules are pure" premise was already false (`explore-rules.mjs` holds module-level state).
2. **A deploy could serve mixed old and new modules.** Only the entry HTML and a few importers carried tags. The 2026-12-30 release changed `habitat-rules.mjs`, `journey-rules.mjs`, `dam-placement.mjs`, `dam-planner.mjs` and `survey-view.mjs` but bumped only `explore.html`'s entry tag. A returning browser whose cached entry had expired but whose cached `habitat-rules.mjs` (plain URL, 10-minute Pages cache) had not would run the new `explore-app.mjs` against the old rules and fail boot with `SyntaxError: The requested module … does not provide an export named 'knowledgePlaces'` — a blank play area. Nobody reported it; the window is narrow, but it is exactly the population that matters (the author and playtesters returning after a deploy).

## The fix

- **Source imports are canonical plain URLs.** Every `?v=` tag was removed from the live module graph (`explore-app.mjs`, `dam-planner.mjs`, `survey-view.mjs`, `explore-scene.mjs`, `lodge-section.mjs`) and from `explore.html`'s stylesheet and script references. One URL per module, therefore one instance — the water cache included. Legacy experiment pages keep their old entry tags; they are not part of the shared graph.
- **The build stamps one release tag across the whole graph.** `scripts/build.mjs` derives a release id from the content of every `playtest/**` runtime file plus the vendored three build, then rewrites every relative module import and every `.mjs`/`.css` asset reference in the built output to `?v=<id>`. A returning browser therefore either keeps the previous release together (its entry references only that release's URLs) or fetches the new release whole; mixed versions cannot assemble. The vendored `three.module.js`/`three.core.js` keep their plain URLs so ~1.2 MB stays cached across releases.
- **The build verifies its own output** and fails on: any relative `.mjs` import untagged or carrying a different tag; any module imported under two distinct URLs; a tagged vendor import; or an unstamped `explore.html` entry or stylesheet. `node scripts/build.mjs [out]` also accepts an output directory (default `dist`).

## Verification and limits

184 tests and build pass on Node 24.24.0 (CI Node 22). Two new tests in `tests/build-tags.test.mjs`: the build stamps one uniform release tag over the whole graph (currently 87 imports), leaves the three vendor imports on plain URLs, and imports every module — `explore-rules.mjs` and `habitat-rules.mjs` checked by name — under exactly one URL; and no source `.mjs` imports a tagged module URL. The headless Edge check passed all 13 sections with 0 failures on both the WebGL and compatibility renderers against the tagged build.

Limits: the release id is a content hash, so rebuilding unchanged sources reproduces the same tag and returning browsers keep their cache; a browser holding a *stale entry HTML* within its 10-minute cache still runs the previous release whole (the old graph is self-consistent), and old-app-plus-new-rules can only break if an export is later removed or renamed. The 2026-12-30 deploy that shipped before this fix remains exposed to the mixed-version window described above until the next push. No device evidence is claimed; the same-deployment boot was verified headless only.
