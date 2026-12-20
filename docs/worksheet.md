# TV feature worksheet

Work down the table in order. Use local builds, synthetic events and read-only discovery on the live system. Test writes in a disposable T3 workspace. Deploy the TV app and companion only with approval.

| Slice | Work | Acceptance check | Result |
| --- | --- | --- | --- |
| 1 · Magic Remote | Compare the original interaction sketch with the shipped guide. Complete wheel and pointer support. | Click the moving subject, scroll a reader, return with Back. | Passed · 13 tests, including moving targets and wheel |
| 2 · Notifications | Catalogue observable T3 events. Add selectable, private, grouped alerts. | Simulate transitions, replay, outage, quiet hours and resolution. | 54 signals across seven groups · 17 Python tests passed |
| 3 · Model | Change an existing thread's model using supported T3 operations. No further creation features. | Check read-only, active, stale and confirmed selections. | Passed · real write and readback on a disposable T3 nightly server |
| 4 · Sub-agents | Discover child conversations from the parent. Reuse the live reader. | Test child selection, live updates, navigation back, missing access and stream cleanup. | Passed · live child ID verified, parent return and streaming tested |
| 5 · Polish | Package and check the changes. Independent Claude Code Fable 5.2 rubric review of the change bundle. | Resolve findings and rerun checks. | Complete · findings addressed, local checks passed, 0.6.3 packaged |

## Polish verification · 20 December 2026

The independent Claude Code Fable 5.2 review graded the submitted bundle **D** due to silent listener failures. The following fixes passed local checks after review. No second grade was requested.

- Stop clears its marker on exit races and reports timeouts. Status file errors leave the feed running. A rejected token is replaced on reconnect.
- Pairing records are cached with certificate checks on every connection. Streaming replies update the existing text block. Old threads resuming no longer produce creation alerts. The pairing manifest matches the app version.
- A temporary loopback T3 nightly server accepted the TV client's model change on an empty thread. The thread readback confirmed the new model, unchanged provider and empty options. No run started.
- 14 Node tests, 17 Python tests and three PowerShell shutdown scenarios passed. The 0.6.3 package passed webOS validation.
- Installed and launched 0.6.3 on the LG C4. Verified the installed version, interactive pairing and live shell connection. The updated companion is live with sign-in enabled. The TV acknowledged a test toast.

## Magic Remote audit

| Original idea | Decision |
| --- | --- |
| Arrows, OK and Back | Retain existing focus, scroll, select and return behaviour. Use the context guide for local exceptions. |
| Wheel | Keep native scrolling over messages and long sheets. Extend the reader's scroll target to the heading and margins. |
| Pointer | Existing buttons, Cityscape and Cat Alley remain. Add jellyfish, Monaco cars, numbers and pit markers. |
| Colour keys | Keep Red for Threads, Green for scenery, Yellow for Theme and Blue for Actions. The earlier layout and creation proposals conflict with these shortcuts. Use 0 for Multi-view and Actions for requests. |
| Voice | Separate investigation. No microphone access added. |
