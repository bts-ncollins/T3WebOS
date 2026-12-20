# T3WebOS

Follow [T3 Code](https://github.com/pingdotgg/t3code) agents from the sofa on an LG webOS TV. See who’s still working, which thread needs an answer and what finished while you were away.

![Dashboard showing one astronaut asking for input, two running agents and recent results](docs/dashboard.png)

**Dashboard** opens when you launch the app. An astronaut waves when a thread needs your input. The finished list shows the latest run of each thread, including failures, cancellations and interruptions. Choose 1, 2, 4, 8, 12 or 24 hours. The TV remembers your choice.

**Threads** groups conversations by project. Move through the list to see the latest 30 messages on the right, with new replies streaming in as they arrive.

![Project list and live conversation side by side](docs/threads.png)

*Both screenshots use sample data.*

## Using the remote

| Screen | Button | Action |
| --- | --- | --- |
| Dashboard | Left / Right | Change the time window |
| Dashboard | Up / Down | Page through activity |
| Dashboard | OK | Open Threads |
| Threads | Up / Down | Browse projects and preview conversations |
| Project heading | OK | Expand or collapse |
| Thread | OK / Right | Move into the conversation |
| Conversation | Up / Down | Scroll through replies |
| Conversation | Left | Return to the thread list |
| Thread list | Red | Return to Dashboard |
| Either view | Blue | Forget the TV session after confirmation |

With the Magic Remote pointer, select any dashboard entry to open that thread directly.

## Build and install

This is a **read-only** client. T3 Code runs on your computer. The TV connects directly over HTTP and WebSocket using orchestration protocol 2.

> [!WARNING]
> Pairing credentials, session tokens and conversations travel over the LAN without encryption. Use a trusted private network. Keep the server off the public internet and remember that anyone with access to the TV can read the conversations.

The instructions below use Windows PowerShell, Node.js 24, the [webOS CLI](https://webostv.developer.lge.com/develop/tools/cli-introduction) in TV mode and the T3 desktop CLI. Enable [T3 network access](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md) and register your TV in Developer Mode. These examples use the TV alias `myTV`.

### 1. Set the server address

From the repository root, replace the example with the **computer’s** LAN IPv4 address and T3 port.

```powershell
'192.0.2.10:3773' | Set-Content server.local.txt -Encoding ascii
node scripts/build.mjs
ares-package --check dist/app
ares-package dist/app -o dist
```

The build sets the client address and the allowed network origins together. Git ignores the local setting and generated package. Rebuild after changing the address or app files.

### 2. Install on the TV

```powershell
ares-install -d myTV dist/com.example.t3webos_0.2.1_all.ipk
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

Version 0.2.1 is a development build. Pairing, streaming and session persistence were tested on an LG C4 with the earlier viewer. The dashboard and grouped thread view have been tested locally and still need a hardware pass.

The dashboard uses T3’s live thread feed. Archived threads, idle subagents and older settled threads can be absent. A thread that starts another run moves back to active work. Use T3 Code on your computer to reply or approve actions.

## Credits

Inspired by [T3 G2](https://github.com/xrehpicx/t3-g2), which showed how to connect a small companion client directly to T3 Code. T3WebOS is an independent project, unaffiliated with LG or T3 Tools.
