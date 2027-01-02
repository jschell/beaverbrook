# Willow Cove reliability and trustworthy decisions (R1–R6)

2027-01-01 · Implementation against main ef883c3 · [Plan](../docs/design/creekside-gameplay-story-plan.md). Implemented / human and device validation open. The changes preserve the existing game, authored sites, day calendar, legacy save keys and existing materials economy.

| Packet | Implementation | Automated evidence |
|---|---|---|
| R1 | Shared loose-pile ceiling, exact felling slot requirement, action rejection before mutation, usable pickup/store and space feedback. | 499/500, exact fit/one short, drop, pickup/store/retry and save round trips in loose-capacity.test.mjs. |
| R2 | Separate empty, restored, rejected and unread slots; centralized resume lock; retry and explicit temporary play; cancel-first restart; verified non-clobbering backup and raw download. | VM malformed/unread, Escape, cancel, temporary mode, storage failures, retry and valid-save replacement checks. |
| R3 | State/save before presentation, fault-tolerant frame scheduling, deduplicated drawing warning, pause after prolonged fault and flush; storage failure retries. | VM persistent draw failure across save interval, reloadable movement, no idle writes, quota recovery. |
| R4 | Numeric current and dry entrance forecasts; separate chamber risk, feasible raise/move advice, safe peak messaging, existing planned dam limitation. | Founding/flood tests across phases, sites, placed dams and supplies; copy tests. |
| R5 | Shared family food and per-home materials, finished/ready/occupied/returned guidance, actual food delta for delivery, lodge diagram remains lodge-specific. | Home relocation and return, mixed and material-only delivery, scene, journey, physical lodge and save fixtures. |
| R6 | Bounded optional pulse exposure witness tracks cycle/home/step/dry; unknown prior exposure cannot award dry-through-high-water; shared transition facts for hold, scene, card and notice. | Legal wet-then-raised, dry-before-peak, moving and reload cases; no repeated hold on ordinary actions; concurrent flood and hunger. |

## Decisions and compatibility

- Loose capacity is a hard save invariant, not a destructive cleanup. Oversized existing saves are rejected and retain their original bytes for export. No speculative repair reader is added.
- Temporary play never writes over protected progress. A distinct prior backup is not overwritten; raw export is offered. Explicit replacement is required, with a fresh read before replacement. Local browser storage is not a durable backup service.
- Pulse exposure spans both pulse steps in the same occupied home. Moving or experiencing a flooded chamber invalidates the continuous-dry witness; raising after exposure is still useful but does not retroactively qualify. Older saves with no evidence can continue without a phantom award.
- A completed shelter can be revisited or moved into/away from without requesting construction twice. Food remains shared; construction materials are local. No balance changes, new quest, story dialogue, persistence service or automatic telemetry.

## Verification and outstanding gates

- Automated tests run via Node 24.24.0; npm ci and npm run build. Tests are deterministic rules/VM and scene harness evidence, not a child playtest.
- A headless Chromium smoke attempt was blocked before browser launch by the missing executable behind /usr/bin/chromium; no actual browser renderer, keyboard, raw-download, touch layout or reduced-motion pass is claimed. The VM covers controls and injected storage failures but cannot certify rendering, focus or native touch.
- On a real device/browser: exercise the rejected-save menu (Escape, Tab/Shift-Tab, cancel focus, retry, download original bytes, explicit replacement, reload), and valid day-5 save; repeat in the placement lab with its separate key. Test WebGL and compatibility at 375×667, 667×375 and 1024×560, including touch drop at capacity, reduced motion, pause/resume. Replay lodge → bend → lodge and meadow → bend, first and second weather cycles, and compare advice to actual water and action availability. Try a wet chamber rescue and coincident hunger; check all warnings survive.
- Existing fresh-player comprehension, performance and native-device gates remain open. Linked issues #2, #3, #8, #15, #23–#27 are not closed. Next implementation packet is G1; then G2 and S1/S2 per the plan.
