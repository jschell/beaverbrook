# Phase 2 — make places matter

2027-01-01. Follow-up to [Phase 1 opening](OPENING-G1-G2-S1-S2.md) and the [gameplay/story plan](../docs/design/creekside-gameplay-story-plan.md). Rule and app-VM evidence is not human or renderer evidence.

| Packet | Delivered | Remaining |
|---|---|---|
| G3 | [Matched and nearest-source fixed-step route replay](G3-ROUTE-BASELINE.md), settlement benefit/cost/risk summary with expandable evidence, and feedback on actual delivered laden distance and swimming. | Full construction travel and time/material break-even; playable real-movement construction witnesses; no adopted terrain/economy changes. |
| G4 | [Opt-in crossing geometry](G4-CROSSING-TRIAL.md) in real movement for tests, local legacy-position escape, advisory seal check, and gold map edges for observed solver water changes after work. | Collision remains OFF in normal gameplay. Verify full return/work routes, interrupted saves, notch/rebuild, packing safeguards, bank/bypass scene guidance, physical-device flash. |
| G5 | Shared water observation policy; unknown is distinct from dry; no remote live fallback, including old saves lacking data; preview excludes unknown comparison cells; selectable discovered map locations and session pin; relevant arrival feedback including bend digging. | Player comprehension, accessible touch/map interaction, native 3D observation boundary. Pin is a location marker, not automatic routing or a persisted goal. |
| S3 | Three qualifying food-return family moments for occupied lodge, meadow, bend; no unverified swimming/patch claims. Real route facts are ephemeral and safe story acknowledgement uses the existing story record. Danger/hunger take priority. | No cosmetic heron, new animation, or device/player comprehension study. |

## Reproduce

- Run npm ci, npm test, npm run build.
- Run the route script as documented in the G3 record, including its crossing-trial option. These are deterministic simulation steps, not human time or a full build-to-harvest cycle.
- In Creekside, complete a first haul, choose a home intent, inspect Home and the expanded Site evidence, perform a real carried return, and compare the resulting message with the route actually taken.
- Open Map and select/pin a discovered location. Observe remembered/unknown tiles, compare a preview where baseline is unknown, and return to the location to refresh actual local observations. Check that the pin does not spend resources or advance time.
- Pack a dam near an observed changed cell; gold edges are solver differences, not gradual filling or flow predictions. Revisit with the map after a new day; the temporary highlight clears.
- Deliver food at each occupied home; the safe family moment can acknowledge what happened. Try a wet or hungry home and confirm urgent guidance wins. Reload an older save; it must not replay previously unknown one-time benefits.

## Gate and next work

No physical phone/tablet, native WebGL, or fresh-player validation was available. Local browser executable was unavailable. Keep issues and milestone gates open. Next implementation wave is G6 (weather decisions), then S4 (setback scenes) and S5 (chapter resolution), with V1 and V2 participant work and G3/G4 follow-up sustained independently. Do not enable experimental collision or make economy changes based on geometry or straight-line distance alone.
