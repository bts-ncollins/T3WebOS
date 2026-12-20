# T3WebOS

Follow [T3 Code](https://github.com/pingdotgg/t3code) agents from the sofa on an LG webOS TV. See who’s working, answer a question, steer a run or leave one conversation running as subtitles. Choose read-only or interactive access when pairing.

![Follow shows the latest reply as subtitles over Deep Water](docs/follow.png)

Select a thread on a scene. Press **OK** for Peek, **Right** for Focus, then **Right** again for Follow. Press **Red** from any of these views to open the same conversation in Threads.

## Phase 6 · Multi-view

Watch two, three or four live conversations at once. Press **0** from a dashboard or Threads, select **Multi-view** in the header, or press **Green** after Cat Alley. Use the arrows to highlight a pane, **OK** to read it in Focus and **Blue** to act on that thread. **Back** from Focus returns to the grid.

![Four live conversations with separate status indicators](docs/multi.png)

Press **Up** from the top row or **0** on the grid to choose threads. Select **Layout** and use Left or Right to change the pane count. Three panes put one large conversation on the left. Select a pane, press Right and choose a thread with OK. The TV saves the layout and fixed thread IDs locally. Changing a pane leaves T3 pins untouched.

| Choose threads | Three panes in light mode |
| --- | --- |
| ![Multi-view thread chooser](docs/lineup.png) | ![One large conversation and two smaller ones](docs/multi-light.png) |

**Follow activity** fills a pane automatically, prioritising requests, then running work and recent results within the On duty window. Settled threads appear only when assigned manually. **Reset to auto** releases all fixed assignments. Empty panes wait for new activity.

For the investigation into toasts over other apps, live TV and HDMI, see [Notifications on the C4](docs/notifications.md).

## Phase 4 · Interactions

Press **Blue** or click **Actions** from any dashboard, Threads, Peek, Team Radio, Focus or Follow. The number beside Actions counts threads flagged for attention by T3. The panel opens on the current thread and shows its pending requests first. **All threads** lets you help another agent without changing the conversation underneath.

Settled threads stay quiet. Their outstanding requests disappear from the TV and its counts without being answered or dismissed. Use **Thread → Unsettle** to bring back any requests that are still pending.

![Choosing an art direction from Cat Alley](docs/questions.png)

Use **Up / Down** to choose a menu item. **Right** or **OK** enters the panel. Move through options with **Up / Down**, press **OK** to select, and **Left** to return to the menu. Use the TV keyboard or a paired keyboard for text. **Back** leaves a text field, backs out of a review or closes Actions. Press **Blue** again to reload the thread and discard unsent edits.

| Feature | Available on the TV |
| --- | --- |
| Requests | Review commands, file reads, edits, permission prompts and MCP app requests. Choose from the provider’s decisions and give feedback on a decline when supported. |
| Questions | Answer single or multiple questions, select one or several options, enter custom text and dismiss asynchronous questions. |
| Messages | Start a run, queue a follow-up, steer the current run or interrupt and restart with new instructions. |
| Plans | Read a proposal, ask for changes or leave plan mode and implement it in the same thread. |
| Queue | Edit, reorder, remove, start, promote to steering or resume held work. |
| Runs | Interrupt, hold the queue, stop an agent or stop the thread and delegated work. Continue interrupted work or retry failed preparation. |
| Collaboration | Review guest messages, feedback reports and handoffs. Answer choices on a linked workflow, resume it or cancel it. |
| Threads | Start a thread, rename, pin, settle, snooze, change plan mode or archive. New threads use the project root, approval-required mode and the displayed model. |

| Review an approval beside Monaco | Send a follow-up from Deep Water |
| --- | --- |
| ![Approval with optional feedback and decision buttons](docs/approval.png) | ![Message composer showing Queue, Steer and Restart](docs/message.png) |

**Confirm** is a separate step. The TV checks the thread again before sending. If someone else has answered or the run has changed, refresh and review the new state. A missing receipt means the outcome is unknown. Check T3 before trying again.

Passwords, machine pairing and project-wide permission changes stay on the computer. The TV can decline a secret request without collecting the secret. See the [interaction audit](docs/interactions.md) for capability limits and test coverage.

## Five ways to monitor a project

Press **Green** to cycle through dashboards. The TV remembers where you left off.

| On duty | Cityscape |
| --- | --- |
| ![Astronauts show active work alongside recent results](docs/dashboard.png) | ![Each project is a building on the skyline](docs/city.png) |
| **Deep Water** | **Monaco** |
| ![Jellyfish show running and waiting threads](docs/water.png) | ![Two agents race while one waits in the pits](docs/race.png) |

**On duty** is the default dashboard. An astronaut waves when a thread needs your input. The finished list shows the latest run of each thread, including failures, cancellations and interruptions. Choose 1, 2, 4, 8, 12 or 24 hours. The TV remembers your choice.

**Cityscape** is the quieter dashboard. Each building represents a project, with mint windows for running threads and amber for input requests. Totals cover all projects. Left and Right move between buildings, Up and Down select a thread, and OK opens it. After 30 seconds without input, controls and the thread title fade out. Remote input brings them back.

**Deep Water** gives each active thread a jellyfish. A request for input turns it amber and brings it to the surface. When you respond in T3 Code, it drifts back down.

**Monaco** puts each active thread in a racing car. Waiting threads stop in the pit lane. Successful runs cross the finish line. Car speed and position are decorative and do not estimate progress.

Both views show up to three threads per page. When work stops, they show the latest results within the time window chosen in On duty. The animated scenes retain their night colours in light mode.

### Cat Alley

![Aristotle, Primrose and friends in Cat Alley](docs/cat-alley.png)

**Aristotle** is a Siberian forest cat with a striped plume of a tail. **Primrose** is grey and white, with a white blaze and matching paws. They patrol the courtyard, hop onto the brick wall and fence, share a bowl and stop to greet each other.

Each cat represents one live or recently finished thread. An amber **!** means it needs input. When a run finishes, the cat curls up to sleep. It wakes if work resumes or leaves 30 minutes after completion. This window is independent of the On duty setting. The alley stays empty when there are no eligible threads.

Match each cat’s number to its project below, or click the cat to open Peek. Each street holds up to six cats.

### Christmas in Cat Alley

![Aristotle and Primrose in scarves beside a snow-covered wall and a Christmas tree](docs/cat-alley-christmas.png)

On Cat Alley, press **Yellow** to open **Theme & season**, **Green** to switch between the classic and Christmas scenes, then **OK** to save. Press **Back** to cancel the preview. You can also click the Christmas button with the Magic Remote.

The TV remembers your choice. Christmas adds falling snow, lights, garlands and striped scarves. The cats keep their threads and the same 30-minute window in both scenes.

## Three ways to read a live conversation

**Peek** slides a reader in from the right while the dashboard keeps moving. Press **Left** to dismiss it. On Deep Water, the selected jellyfish drifts into the space beside the reader.

In Monaco, **Team Radio** matches the car’s number and colour. The signal bars animate while the agent writes. A car in the pits turns the header amber. The conversation stays open when the run finishes.

![Team Radio beside the Monaco circuit, following car 01](docs/team-radio.png)

**Focus** gives longer replies a wider, centred reader with larger text and a dimmed dashboard behind it. Scroll up to pause automatic scrolling. New text keeps arriving while you read. Press **OK** to catch up.

![A live reply in Focus with the Aurora theme](docs/focus.png)

**Follow** shows the last three lines of the latest message over the dashboard. Press **Green** to change the scenery while staying on the same thread. The final reply stays visible when the run finishes. Press **OK** to reopen Peek or **Back** to stop following.

## Threads on the TV

**Threads** groups conversations by project. Move through the list to see the latest 30 messages on the right, with new replies streaming in as they arrive.

![Project list and live conversation side by side](docs/threads.png)

*All screenshots use sample data.*

## Appearance

Press **Yellow** or click **Theme** to preview colours on the current screen. Left and Right cycle through Solar, Aurora, Nebula and Lunar. Up or Down switches between OLED black and light mode. Press OK to save or Yellow again to cancel. The TV remembers one choice across all screens.

Solar with a pure black background is the default. Light mode gives each palette a tinted background and darker text.

## Using the remote

| Screen | Button | Action |
| --- | --- | --- |
| Dashboard | Green | Cycle On duty, Cityscape, Deep Water, Monaco, Cat Alley and Multi-view |
| Dashboard or Threads | 0 or keyboard M | Open Multi-view |
| Multi-view | 0 or Up from the top row | Choose threads and layout |
| Multi-view | OK / Blue / Red | Open Focus, Actions or Threads for the highlighted pane |
| Cat Alley | Yellow, Green, OK | Switch the Christmas scene on or off and save |
| Dashboard | Red | Open Threads |
| Dashboard | OK | Peek at the selected thread |
| Deep Water / Monaco / Cat Alley | Left / Right | Select a thread |
| Deep Water / Monaco / Cat Alley | Up / Down | Change page |
| Cityscape | Left / Right | Select a project |
| Cityscape | Up / Down | Select a thread in the project |
| On duty | Left / Right | Change the time window |
| On duty | Up / Down | Select active and finished threads across pages |
| Peek / Focus | Up / Down | Scroll through the conversation |
| Peek / Focus | OK | Resume following the latest reply |
| Peek | Left / Back | Close Peek |
| Peek | Right | Expand into Focus |
| Focus | Left / Back | Return to Peek |
| Focus | Right | Start Follow |
| Follow | Green | Cycle dashboards while following the same thread |
| Follow | OK / Right | Open Peek / Focus |
| Follow | Left / Back | Stop following |
| Peek / Focus / Follow | Red | Open the current thread in Threads |
| Threads | Up / Down | Browse projects and preview conversations |
| Project heading | OK | Expand or collapse |
| Thread | OK / Right | Move into the conversation |
| Conversation | Up / Down | Scroll through replies. Moving up pauses automatic scrolling |
| Conversation | OK / Right | Jump to the newest text and resume following |
| Conversation | Left | Return to the thread list |
| Thread list | Red | Return to Dashboard |
| Any dashboard or reader | Blue or keyboard A | Open Actions |
| Actions | Blue | Refresh requests and clear unsent edits |
| Actions | TV session | Check permissions or forget the session after confirmation |

With the Magic Remote pointer, click a thread entry or the selected Cityscape building to open Peek. Use the buttons along the bottom to change modes. Click outside the reader to dismiss it.

## Build and install

T3 Code runs on your computer. The TV connects directly over HTTP and WebSocket using orchestration protocol 2.

> [!WARNING]
> Pairing credentials, session tokens, conversations and actions travel over the LAN without encryption. Use a trusted private network and keep the server off the public internet. Anyone with access to an interactively paired TV can send instructions, authorise commands and stop work. Choose read-only access for a shared screen.

The instructions below use Windows PowerShell, Node.js 24, the [webOS CLI](https://webostv.developer.lge.com/develop/tools/cli-introduction) in TV mode and the T3 desktop CLI. Enable [T3 network access](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md) and register your TV in Developer Mode. These examples use the TV alias `myTV`.

### 1. Set the server address

From the repository root, replace the example with the **computer’s** LAN IPv4 address and T3 port.

```powershell
'192.0.2.40:3773' | Set-Content server.local.txt -Encoding ascii
node scripts/build.mjs
ares-package --check dist/app
ares-package dist/app -o dist
```

The build sets the client address and the allowed network origins together. Git ignores the local setting and generated package. Rebuild after changing the address or app files.

### 2. Install on the TV

```powershell
ares-install -d myTV dist/com.example.t3webos_0.6.0_all.ipk
ares-launch -d myTV com.example.t3webos
ares-inspect -d myTV com.example.t3webos
```

### 3. Pair once

Keep the app visible and leave the inspector running. In another terminal on the T3 computer, replace `PORT` with the **localhost port** printed by `ares-inspect`. Existing read-only sessions stay read-only. To switch, open **Blue → TV session → Forget this TV session** first.

Choose **one** pairing command, then check the connection.

```powershell
node scripts/tv.mjs PORT pair              # Read only
node scripts/tv.mjs PORT pair-interactive  # Read and operate

node scripts/tv.mjs PORT
```

The helper sends a single-use credential through the inspector. Both modes request `orchestration:read`. Interactive pairing adds `orchestration:operate`. The app rejects broader credentials. Check `paired`, `interactive` and the connection state. Stop the inspector with Ctrl+C. The TV stores the session locally. To invalidate it on the server, revoke the session in T3 Code.

## Current status

Version 0.6.0 adds Multi-view. Each visible conversation has one live subscription, shared with Focus and Threads. Hiding the app releases the subscriptions.

Version 0.4.1 was installed and launched on an LG C4. The TV retained its interactive pairing and connected to the live thread feed. Multi-view has been tested in desktop Chromium with sample data.

Run `node --test tests/*.test.mjs` for the client, conversation, dashboard and interaction checks. The browser checks use sample data and look for Chrome in the standard Windows installation folder. Set `CHROME_PATH` to use another Chromium executable.

The dashboard uses T3’s live thread feed. Archived threads, idle subagents and older settled threads can be absent. A thread that starts another run moves back to active work.

## Credits

Inspired by [T3 G2](https://github.com/xrehpicx/t3-g2), which showed how to connect a small companion client directly to T3 Code. T3WebOS is an independent project, unaffiliated with LG or T3 Tools.

Monaco uses adapted [circuit geometry](https://github.com/bacinger/f1-circuits) by Tomislav Bacinger under the [MIT licence](app/CIRCUIT-LICENSE.txt).

[Nunito](https://github.com/google/fonts/tree/main/ofl/nunito) is bundled under the [SIL Open Font License 1.1](app/Nunito-OFL.txt).
