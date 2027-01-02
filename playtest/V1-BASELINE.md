# V1 formative baseline protocol

Status: protocol and local record template ready; no participant session has been run. This is a formative observation, not a usability pass or release gate.

## Run conditions

- Use the current stabilized build before G1/S1–S5 guidance changes. Record the full commit SHA and date. Do not publish a participant save or upload a log.
- Invite 3–5 willing players near the intended age (about 8–10+) per round. Obtain guardian permission and the player's assent. Participation is voluntary; stop immediately on request, discomfort, or frustration. Do not collect names, faces, school, contact details, or other identifying information.
- Use a fresh local save for each natural-play session. Check that it is new and that storage is writable. Never overwrite a family save. Keep device, browser, renderer, viewport, input method, and accessibility settings consistent within a comparison round where possible.
- A facilitator may read the task and questions exactly as written. Do not coach, point, explain controls, or correct an action during the first ten minutes. If the player asks for help, record the request and give only the smallest neutral prompt listed below.
- Keep raw observations local. Use anonymous session IDs such as `B01`; delete notes if permission is withdrawn.

## Natural first-use session (up to 10 minutes)

1. Start on the title/menu screen and confirm the fresh-run state. Say: **“Help this family get ready for low water.”** Start timing at the first controllable frame.
2. Observe quietly. Record first movement, first purposeful interaction, first useful delivery to home, accidental actions, pauses, help requests, and any prediction the player volunteers before resting. Timestamp each event to the nearest 10 seconds.
3. If the player is stuck for about 30 seconds, ask once: **“What are you trying to do?”** Record their exact short answer and do not reinterpret it. After another 30 seconds, offer one help level and record it: H1 “What could you try next?”, H2 “Can you find a nearby source and bring something home?”, H3 direct control instruction. Stop if they remain stuck or ask to stop.
4. Before the first rest, if the player has not made a prediction, ask: **“What do you think will happen after you rest?”** Mark this as prompted, separate from an unsolicited prediction.
5. At ten minutes, or earlier on request, ask: **“Where would you live, and why?”**, **“What will happen after rest?”**, and **“What could you try now?”** Do not reward a particular answer. Ask for a short retelling before offering another voluntary turn.

## Seeded comprehension sessions

Use separate labelled local saves only when a complete natural run is impractical. Verify each fixture with the save validator and record the fixture label. Keep these results separate from natural discovery:

- **First success:** a save at the first witnessed low-water success. Ask what changed and what the family gained.
- **Dry day 6:** ask what the next rest is expected to change and what the player could do first.
- **Wet peak:** ask what became wet, what was lost, when recovery is expected, and what could be tried next.

Do not claim a player discovered the arc from a seeded save. Record any branch not observed as **untested**.

## What counts as evidence

- Count unique players as the denominator. Report counts as `n/N`, not percentages alone. Separate unprompted action, prompted action, and facilitator-led completion.
- “Useful delivery” means a real carried load was delivered to a home or local construction site; harvesting alone does not count.
- “Prediction” means the player states an expected post-rest outcome before it occurs. Preserve the wording briefly and mark whether prompted.
- Two independent stalls at the same step trigger a redesign trial, not a claim that the proposed redesign works. Any lost save blocks release. If most players choose one home, ask why before changing balance.
- Device/rendering faults, facilitator deviations, interruptions, and unobserved branches remain explicit. A successful automated test or developer run cannot replace this protocol.

## Local session record template

Copy one block per participant. Do not put names or identifying information in it.

```text
Session ID:
Date / build SHA:
Natural fresh run or seeded fixture (label):
Device / OS / browser / renderer / viewport:
Input / accessibility settings:
Guardian permission and player assent confirmed: yes / no
Task and start condition:
Elapsed time at stop:
First movement (time / action):
First purposeful action (time / action):
First useful delivery (time / what / time, or not reached):
Accidental actions / recovery:
Help requests and exact prompt level (H1/H2/H3):
First prediction before rest (unprompted / prompted / none; short quote):
Where would you live, and why? (short quote):
What will happen after rest? (short quote):
What could you try now? (short quote):
Retelling / explanation (short quote):
Blocker or confusion step:
Expected result:
Actual result:
Save loss or storage issue (yes/no; details):
Packet ID:
Facilitator deviations / branches not observed:
Stop reason:
```

## Automated baseline before guidance

Pinned stabilized baseline: [4638020](https://github.com/jschell/beaverbrook/tree/4638020ee2cf196f825f426dc2ab2516e517cc2d). To conduct a genuine pre-guidance participant round, serve that exact build in a separate origin/profile, not the latest Pages deployment. No participants have been observed.

`node scripts/v1-first-trip.mjs` uses identical 50 ms movement steps and actual prune, store, entrance and rest actions. On Node 24.24.0 the baseline and revised rules produced identical observations: prune at 0.50 simulated seconds, store at 2.10 simulated seconds, food 7 after delivery, food 5 and day 2 after rest, 3.63 units traveled. The fixed input deliberately knows where to go; these timings are not player discovery times. The revised VM suite additionally checks an optional cue, food delivery, choice, dismissal, and reload. This is a regression comparator, not evidence the UI improved human comprehension.
