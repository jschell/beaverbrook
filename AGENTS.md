# Beaverbrook repository guidance

The user authorized the first basic Three.js/vanilla JavaScript playtest on 2026-11-09, superseding the earlier documentation-only boundary for this experiment.

- Scope: Riverbank Refuge shelter choice, clues, authored water-stage changes, work/supplies, recovery and local test export.
- Keep gameplay rules separate from rendering and HTML controls.
- The current plan is docs/design/engagement-roadmap.md (2026-12-28): readable HUD basics and a safe save restore, then a founding arc in the main mode, then a telegraphed flood pulse and later phases, for players around ages 8–10+ on the static browser playtest. Its phases are proposals until each lands with its implementation record. The earlier gathering/building direction is docs/design/first-creek-gathering-and-building.md; its specific costs/formulas remain proposals. Procedural maps, family AI and a broader game remain deferred.
- [Creekside gameplay, family story and reliability plan](docs/design/creekside-gameplay-story-plan.md) (2027-01-01) is the follow-up to the six implemented engagement slices. R1–R6 are implemented; see the [implementation record](playtest/RELIABILITY-R1-R6.md). G1, G2, S1 and S2 are implemented; V1 protocol and scripted baseline are ready. See the [opening record](playtest/OPENING-G1-G2-S1-S2.md). Phase 2 delivered G3 recurring-route evidence and decision feedback, a default-off G4 crossing trial and water-change feedback, G5 knowledge and map changes, and S3 family moments; see the [settlement record](playtest/SETTLEMENT-G3-G4-G5-S3.md). Start next with G6, S4 and S5 while retaining G3/G4 follow-up gates. Device and player validation remain open; no milestone gate is closed.
- Start with README.md, docs/design/engagement-roadmap.md, docs/IMPLEMENTATION-BACKLOG.md, playtest/README.md and docs/design/riverbank-refuge-paper-candidate.md.
- Preserve the distinction between proposals, implemented test behavior and verified findings. No claim of enjoyable gameplay or biological fidelity without evidence.
- Run npm test and npm run build for relevant changes. Node 22 or newer; CI uses 22. The worktree may be CRLF under core.autocrlf, so tests that read module source normalize line endings before matching; keep that when adding such tests. Browser verification must disclose WebGL/compatibility limits.
- Keep Pages deployment limited to static playtest output. Do not upload player logs automatically.

- Track actionable improvements in GitHub issues and docs/IMPLEMENTATION-BACKLOG.md. Update the affected issue, discussion disposition and experiment implementation record together. Keep completed behavior separate from human/device validation; superseded items must identify their replacement.
