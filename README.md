# T3WebOS

Follow [T3 Code](https://github.com/pingdotgg/t3code) agents from the sofa on an LG webOS TV. See who’s still working, which thread needs an answer and what finished while you were away.

## Four ways to monitor a project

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
| Dashboard | Green | Cycle On duty, Cityscape, Deep Water and Monaco |
| Deep Water / Monaco | Left / Right | Select a thread |
| Deep Water / Monaco | Up / Down | Change page |
| Deep Water / Monaco | OK | Open the selected thread |
| On duty | Left / Right | Change the time window |
| On duty | Up / Down | Page through activity |
| On duty | OK | Open Threads |
| Threads | Up / Down | Browse projects and preview conversations |
| Project heading | OK | Expand or collapse |
| Thread | OK / Right | Move into the conversation |
| Conversation | Up / Down | Scroll through replies |
| Conversation | Left | Return to the thread list |
| Thread list | Red | Return to Dashboard |
| Any view | Blue | Forget the TV session after confirmation |

With the Magic Remote pointer, select any dashboard entry to open that thread directly.

## Build and install

This is a **read-only** client. T3 Code runs on your computer. The TV connects directly over HTTP and WebSocket using orchestration protocol 2.

> [!WARNING]
> Pairing credentials, session tokens and conversations travel over the LAN without encryption. Use a trusted private network. Keep the server off the public internet and remember that anyone with access to the TV can read the conversations.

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
ares-install -d myTV dist/com.example.t3webos_0.2.4_all.ipk
ares-launch -d myTV com.example.t3webos
ares-inspect -d myTV com.example.t3webos
```

### 3. Pair once

Keep the app visible and leave the inspector running. In another terminal on the T3 computer, replace `PORT` with the **localhost port** printed by `ares-inspect`.

```powershell
node scripts/tv.mjs PORT pair
node scripts/tv.mjs PORT
```

The helper requests a single-use credential scoped to `orchestration:read` and submits it through the inspector. Look for `paired: true` and a live connection. Stop the inspector with Ctrl+C. The TV stores the session locally. To invalidate it on the server, revoke the session in T3 Code.

## Current status

Phase 2 (0.2.4) includes four dashboards, project navigation and theme selection. Pairing, streaming and session persistence were tested on an LG C4 with the earlier viewer. The dashboard and grouped thread view have been tested locally and still need a hardware pass.

The dashboard uses T3’s live thread feed. Archived threads, idle subagents and older settled threads can be absent. A thread that starts another run moves back to active work. Use T3 Code on your computer to reply or approve actions.

## Credits

Inspired by [T3 G2](https://github.com/xrehpicx/t3-g2), which showed how to connect a small companion client directly to T3 Code. T3WebOS is an independent project, unaffiliated with LG or T3 Tools.

Monaco uses adapted [circuit geometry](https://github.com/bacinger/f1-circuits) by Tomislav Bacinger under the [MIT licence](app/CIRCUIT-LICENSE.txt).
