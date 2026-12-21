# TV feature worksheet

Work down the table in order. Use local builds, synthetic events and read-only discovery on the live system. Test writes in a disposable T3 workspace. Deploy the TV app and companion only with approval.

| Slice | Work | Acceptance check | Result |
| --- | --- | --- | --- |
| 1 · Magic Remote | Compare the original interaction sketch with the shipped guide. Complete wheel and pointer support. | Click the moving subject, scroll a reader, return with Back. | Passed · 13 tests, including moving targets and wheel |
| 2 · Notifications | Catalogue observable T3 events. Add selectable, private, grouped alerts. | Simulate transitions, replay, outage, quiet hours and resolution. | 54 signals across seven groups · 17 Python tests passed |
| 3 · Model | Change an existing thread's model using supported T3 operations. No further creation features. | Check read-only, active, stale and confirmed selections. | Passed · real write and readback on a disposable T3 nightly server |
| 4 · Sub-agents | Discover child conversations from the parent. Reuse the live reader. | Test child selection, live updates, navigation back, missing access and stream cleanup. | Passed · live child ID verified, parent return and streaming tested |
| 5 · Polish | Package and check the changes. Independent Claude Code Fable 5.2 rubric review of the change bundle. | Resolve findings and rerun checks. | Complete · findings addressed, local checks passed, 0.6.3 packaged |
| 6 · Cat Alley — The Sims treatment | Give the cats persistent personalities, friendships and routines. Let their behaviour tell the story of each thread. | Reopen both Alley variants, check memories and status cues, then open a kitten's linked conversation. | 0.6.4 installed · forecast and daylight added and verified in 0.10.0 |
| 7 · Air Traffic Control | Build a selectable airport dashboard with one flight per thread and introduce the shared dashboard gallery. | Follow a flight from departure to landing, spot a request or failure, and test gallery selection and cancellation with the pointer and D-pad. | 0.7.0 installed · gallery, Follow and flight statuses tested |
| 8 · The Evening Bulletin | Present a personalised evening news programme about the day's T3 activity. | Check the greeting, verify headlines and counts on busy and quiet days, and open a story with the remote. | 0.8.0 installed · busy and quiet editions tested |
| 9 · While You Were Away | Replay the highlights since the viewer last left the app. | Simulate a film-length absence, open a highlight, resume the recap and check a quiet return. | 0.9.0 installed · simulated absence, prompt and quiet return tested |
| 10 · The Observatory | Explore project and agent activity over time on an OLED-friendly analytics dashboard. | Change the time range, check totals against sample history and verify how missing usage and cost data appear. | 0.10.0 installed · 0.10.1 verified with offline narration |

## Shared dashboard gallery · Introduce in slice 7 and extend with every dashboard

- Open a modal styled like Actions with **Green** or a **Dashboards** button. Replace cycling through every view. Keep Red for Threads, 0 for Multi-view and the existing Green shortcut inside Theme & season.
- Give every dashboard a recognisable widescreen preview, its name and a one-line description. Use a three-column grid with a clear current-view badge and a separate focus ring. Animate the focused preview and show the selected Cat Alley season.
- Start on the current or last-used dashboard. Use arrows to browse, OK or a pointer click to switch directly, and Back to cancel. Show these controls in the modal. Browsing must leave the underlying view and thread selection intact.
- Check that Back restores the exact reader and scroll position, Follow keeps its thread across a switch, and only confirmed choices are remembered. Update the on-screen guides and README when the gallery ships.

## 6 · Cat Alley — The Sims treatment

- Keep Aristotle the Siberian and Primrose the grey and white cat recognisable across visits. Remember favourite spots and friendships locally. Cats from projects that work together grow familiar with each other.
- Show active sub-agents as kittens near their parents. A cat needing approval taps at a window, a failed run knocks over a flowerpot and a long-running cat stops for a wash.
- Let finished cats curl up in a little cat café. Keep the existing limit of live threads and those finished in the last 30 minutes.
- Bring in local daylight, weather, seasons and special occasions while preserving the Christmas switch. Give Aristotle an occasional stroll along the edge of Peek, keeping text and controls readable.

## 7 · Air Traffic Control

- Give each thread a callsign. Queued flights taxi, running flights take off, waiting flights circle and completed flights land. Distinguish routine holding from a request for clearance or an emergency.
- Pair the airspace with a readable flight board. Keep aircraft and board selection in sync. Let the viewer open Peek, Focus or Actions and return to the same flight with Back.

## 8 · The Evening Bulletin

- Open with “Good evening” and include the viewer’s name when configured in `.env.name`. Lead with the day's biggest story, then cover project highlights, completed work and decisions still waiting for the viewer.
- Use animated headlines, charts and optional narration. Keep the full bulletin readable with sound off.
- Base each story on recorded T3 activity. A quiet day gets a short edition. Press OK to open the featured thread and Back to resume the bulletin.

## 9 · While You Were Away

- When the viewer returns from another app or input, offer a roughly 30-second chronological recap of significant changes since departure. Prioritise outstanding decisions, failures, completions and agent handoffs. Skip the prompt when nothing changed.
- Let the viewer pause, skip, open a featured conversation with OK and return to the same story with Back. Keep the latest recap available from the gallery.
- Check what history T3 can supply while the TV app is suspended. Use the companion if needed and label gaps in coverage. Avoid replaying the same events on the next return.

## 10 · The Observatory

- Present an overview of activity across projects with a time-of-day heatmap, concurrent agent counts, completed runs, failures and time spent waiting for input.
- Let the viewer change the time range and select a project or provider for a closer look. Show model usage, tokens and estimated costs where supported. Distinguish estimates and unavailable data from measured zeroes.
- Use deep blacks, readable chart labels and restrained motion. Keep key figures legible from the sofa and offer a way to inspect the threads behind a chart.

## C4 verification · Slices 6–10

Each slice passed the app and companion suites and was installed and launched separately on the C4. The final 0.10.1 build reported nine dashboards, interactive pairing and a live shell connection. The TV fetched the configured town's forecast including sunrise and sunset. The location is in the ignored local weather file. Offline seasonal effects remain available if the forecast is unreachable.

The Bulletin's presenters, stitched recap and Observatory ridge chart were checked with synthetic data. On-device voice discovery returned no local English voices. The TV loaded the packaged greeting audio and reported its duration without starting playback. Press **1** during the Bulletin for optional offline narration.

Recaps and analytics use bounded T3 thread history. Hidden and archived work may be absent. Incomplete reads are labelled. The TV's normal read scope could not retrieve account usage pricing. Estimates require a local rate table. This build leaves unknown costs blank with a dash.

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
| Colour keys | Keep Red for Threads, Green for the dashboard gallery, Yellow for Theme and Blue for Actions. The earlier layout and creation proposals conflict with these shortcuts. Use 0 for Multi-view and Actions for requests. |
| Voice | Separate investigation. No microphone access added. |
