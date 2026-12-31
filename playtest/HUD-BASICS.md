# HUD basics and safe save restore

2026-12-28 · [#23](https://github.com/jschell/beaverbrook/issues/23), first slice of the [engagement roadmap](../docs/design/engagement-roadmap.md).

## Use and player decision

Rules are unchanged. This slice makes the current goal and instructions readable before the founding arc adds more text.

- The home panel summary shows the live goal, so the goal stays visible when the panel is collapsed.
- Messages stay 22 seconds after the first delivery (previously 12). “Need a nudge?” advice stays until dismissed.
- Saving problems no longer appear inside gameplay hints. The footer reads “Progress is not saving in this browser.” when a save fails.
- Decision text has a 12 px floor at every width; the nearby story and the outcome cards use 13 px. Header navigation, the readout chips and the footer keep their earlier sizes.
- Reduced motion is read live. Changing the system preference stops body bob, leg swing and family swim motion without a reload.
- A first win: the first night the family eats fully behind a swimmable way home, on any water stage with food left, shows a small “A good first night” card. If that same night is also the first low-water night, only the larger “A home through low water” card appears.

## Save restore

Boot goes through `restoreHabitat`, which reports new, restored or rejected with a reason. A rejected save is never overwritten. It is copied to `<save key>-rejected`, the menu explains what happened, “Take to the creek” is unavailable, and only “Start fresh” begins saving a new creek. Reasons distinguish an unreadable save, a save from an earlier version, and records that do not balance.

## Rules and representation

- Journey metadata gains `firstNight`, a day number or null. Saves without the field still load and gain no recognition; a forged future day is rejected.
- The first-night witness requires a real rest with two food eaten, at least two food left, and approach depth of at least 0.32 before the rest. It is recorded once and announced once.
- Hint and feedback copy was rewritten in short sentences and says “home” where it previously mixed home, lodge and approach. Phrases that tests pin are kept.
- Work markers are unchanged. A marker acts only when the player is already within reach of that site; otherwise the tap selects the site and explains it.

## Verification and limits

136 tests and build pass (Node 24.24.0 locally; CI uses 22). New tests cover restore outcomes, the first-night witness and its single announcement, a forged record, older saves without the record, a live reduced-motion change, and the first boot test of `explore-app.mjs`: a rejected save is preserved and copied aside, restart happens only on request, the first-night card appears through the real store and rest buttons, and a storage failure is reported outside gameplay copy.

A headless desktop browser check was run; it is described below and does not replace device acceptance.

Browser check (2026-12-28): Microsoft Edge 159.0.4402.78 headless on Windows, driven through the Chrome Devtools Protocol with real key and mouse events and no added dependencies, against the production build. Two runs: the default run reported the `WebGL` renderer; a second run with WebGL disabled reported the `Compatibility renderer`. Both passed the same checks:

- Boot shows the menu, the goal line mirrors the chapter goal, and the footer is silent while saving works.
- The first night with real input: walking to the willow, pruning with E, walking home, storing with E, then deepening the entrance and resting through the nearby-panel buttons. The “A good first night” card appears, fits the viewport, closes through its button, and the save records night 2 with no low-water outcome.
- An ordinary message hides about 21 seconds after it appears.
- Three rejected saves (unbalanced, unreadable, earlier version) each show their reason, stay in place, are copied aside, make “Take to the creek” unavailable, and “Start fresh” then saves a new creek.
- With saving blocked, the footer reports it and gameplay hints do not.
- A reduced-motion preference change applies without a reload.
- The 15 CSS viewports from the [iPad layout review](IPAD-LAYOUT-REVIEW.md): no horizontal overflow; nudge and hint stay above the bottom controls; the HUD stays between the header and the controls; the nearby panel stays fully in view; map and planner, with their close buttons, stay in view and close through them; the planner work area keeps at least 330 px; the pause menu top stays reachable (y20 at 1024×560). Computed sizes met the 12 px floor (13 px for the story and card) at all 15, and measured buttons and disclosures were at least 44 px high.

Limits: this is one desktop headless Chromium, not a device. It used mouse and keyboard only, with no touch, Safari, iPadOS or safe-area behavior, and it says nothing about graphics performance on real hardware. Native acceptance for [#17](https://github.com/jschell/beaverbrook/issues/17) and [#15](https://github.com/jschell/beaverbrook/issues/15) remains open, and whether children understand the new copy and card is unobserved ([#7](https://github.com/jschell/beaverbrook/issues/7)). Tests and headless checks do not establish enjoyment.

## Next work

Native iPad checks from the iPad layout review with the larger text (#17, #15), and the fresh-player validation (#7), are the open follow-ups; the engagement-roadmap slices that followed are recorded separately.
