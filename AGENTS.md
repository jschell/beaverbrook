# Beaverbrook repository guidance

The user authorized the first basic Three.js/vanilla JavaScript playtest on 2026-11-09, superseding the earlier documentation-only boundary for this experiment.

- Scope: Riverbank Refuge shelter choice, clues, authored water-stage changes, work/supplies, recovery and local test export.
- Keep gameplay rules separate from rendering and HTML controls.
- The current plan is docs/design/engagement-roadmap.md (2026-12-28): readable HUD basics and a safe save restore, then a founding arc in the main mode, then a telegraphed flood pulse and later phases, for players around ages 8–10+ on the static browser playtest. Its phases are proposals until each lands with its implementation record. The earlier gathering/building direction is docs/design/first-creek-gathering-and-building.md; its specific costs/formulas remain proposals. Procedural maps, family AI and a broader game remain deferred.
- [Creekside gameplay, family story and reliability plan](docs/design/creekside-gameplay-story-plan.md) (2027-01-01) is the proposed follow-up to the six implemented engagement slices. Start with R1–R3 for save safety, then check forecasts and home guidance. The plan includes implementation packets and separate device and player acceptance criteria. No runtime changes or gate closures are implied.
- Start with README.md, docs/design/engagement-roadmap.md, docs/IMPLEMENTATION-BACKLOG.md, playtest/README.md and docs/design/riverbank-refuge-paper-candidate.md.
- Preserve the distinction between proposals, implemented test behavior and verified findings. No claim of enjoyable gameplay or biological fidelity without evidence.
- Run npm test and npm run build for relevant changes. Node 22 or newer; CI uses 22. The worktree may be CRLF under core.autocrlf, so tests that read module source normalize line endings before matching; keep that when adding such tests. Browser verification must disclose WebGL/compatibility limits.
- Keep Pages deployment limited to static playtest output. Do not upload player logs automatically.

- Track actionable improvements in GitHub issues and docs/IMPLEMENTATION-BACKLOG.md. Update the affected issue, discussion disposition and experiment implementation record together. Keep completed behavior separate from human/device validation; superseded items must identify their replacement.
