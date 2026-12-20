# Notifications on the C4

The optional Windows companion watches T3 while you watch something else. A system toast such as **T3 Code  |  2 threads need your input** leaves playback alone. Open T3WebOS and press **Blue** to review Actions. The C4 displayed the toast with the app in the background, but remote selection didn't work.

## Setup on the Windows computer running T3

Use PowerShell 7, Python 3.11 or newer with `pythonw.exe`, and the T3 desktop CLI at `%USERPROFILE%\.t3\bin\t3.cmd`. Keep the computer and TV on the same trusted network. Run these commands from the checkout, replacing the example IP with your TV's reserved IPv4 address. Have the TV on for pairing.

```powershell
python -m pip install -r companion/requirements.txt
.\companion\control.ps1 Pair -TV 192.0.2.50
.\companion\control.ps1 Install -TV 192.0.2.50
.\companion\control.ps1 Test
```

Approve the controller on the TV during **Pair**. Skip pairing if this Windows account already has the trial controller key. **Install** starts real alerts immediately and creates a shortcut in the current user's Startup folder. **Test** sends one synthetic toast, even during quiet hours. An acknowledgement means the TV service accepted it. Visibility depends on the current source and firmware.

| Command after `.\companion\control.ps1` | Effect |
| --- | --- |
| `Status` | Shows the listener state, last heartbeat, accepted live toast count since startup and sign-in setting. |
| `Stop` | Pauses until manually started or the next sign-in. |
| `Start` | Resumes the installed copy without changing the sign-in setting. |
| `Disable` | Stops alerts and removes the sign-in shortcut. Keeps the pairing and installed files. |
| `Install -TV 192.0.2.50 -Quiet 22:30-08:00` | Updates the installed copy, enables startup and sets daily quiet hours in Windows local time. Omit `-Quiet` to clear them. Use `-Port` if T3 uses a port other than 3773. |

## Notification catalogue

Choose groups when installing. The default is **attention** with generic counts. Combining groups uses short event names and counts, with up to three kinds per toast and a count of any other kinds. No titles, message text, model names, paths, URLs or commands appear. Use `-Events all` to enable all 54 signals.

```powershell
.\companion\control.ps1 Install -TV 192.0.2.50 -Events attention,problems,agents,work -Quiet 22:30-08:00
```

| Group | Every supported signal |
| --- | --- |
| attention | Question, command approval, file read, file change, permission, app request, other input, plan ready, guest message count increase |
| problems | Failed, interrupted, cancelled, usage limit reached, thread error, waiting, blocked on another thread |
| work | Finished, running, queued, preparing, starting, stop requested, rolled back, limit recovery scheduled |
| agents | Failed, waiting, interrupted, cancelled, completed, running, queued for child threads identified as sub-agents |
| background | Pending agent task, command, monitor, other background job, all background tasks cleared |
| changes | Created, forked, model, interaction mode, runtime mode, pin, unpin, branch, snoozed, snooze cleared, goal status, PR linked, merged, closed, ready for review, draft |
| connection | Established T3 connection lost for at least one minute, then restored. Separate from thread batches. |

This list covers observable shell transitions. A cleared task may have failed. A run may skip transient states. Provider-private work, conversation-only prompts, CI results and per-token output have no reliable shell signal here.

## What triggers a toast?

- By default, a new approval or question, actionable plan, or increase in waiting guest messages. Running and finishing alone stay quiet unless enabled. The controller doesn't request access to the current input, so alerts can also appear while T3WebOS is visible.
- Only [requests flagged in the shell feed](interactions.md#what-signals-an-interaction) can trigger a toast. Some feedback and handoff requests appear only inside a conversation.
- The first snapshot is silent. The companion groups new requests for five seconds, counts each thread once and spaces alerts at least 30 seconds apart. It rechecks T3 before sending and skips answered, settled, removed and archived work.
- A short T3 disconnect triggers a fresh snapshot with request deduplication. After 90 seconds offline the listener starts from a silent baseline. Quiet hours discard alerts. An unreachable TV or lost acknowledgement drops that batch to avoid replaying old requests later.
- New thread and fork alerts require a creation timestamp from the current monitoring period. Resuming an older settled thread won't trigger a creation alert.

## Local data and troubleshooting

The listener runs as a hidden per-user process. It reads the shell feed over loopback with a one-day `orchestration:read` token held in memory and renews it after 23 hours or when T3 rejects it with HTTP 401. Use **Disable** before revoking the session to stop automatic renewal. It never requests thread transcripts or takes actions. T3WebOS keeps its own interactive session.

The controller requests only `WRITE_NOTIFICATION_TOAST` over WSS on port 3001. Pairing pins the TV certificate and protects the controller key with Windows user encryption at `%LOCALAPPDATA%\T3WebOS\<TV-IP>.dpapi`. The installed scripts, settings and status live in the adjacent `companion` folder. Keep the key private. A certificate mismatch stops delivery. Verify the TV identity before moving the old key aside and pairing again.

If status shows **Retrying**, check that the T3 desktop app is running and the port matches. The listener retries automatically. If the TV is silent, try **Test** with the TV awake. Check the last live delivery result in **Status**. The listener never wakes the TV, changes inputs or launches an app.

The listener caches the decrypted pairing record in memory and checks the encrypted file and TV certificate on each connection. If Windows blocks a status update, the heartbeat can temporarily lag while the listener keeps running.

Run `python -B -m unittest discover -s companion -v` on Windows to test the alert policy and simulated delivery. Run `pwsh -NoProfile -File companion/test_control.ps1` to test shutdown races in a temporary folder. Both checks leave the installed listener alone.

## C4 trial · 20 December 2026

Tested with T3WebOS 0.6.0 and webOS TV SDK 9.2.4. A Windows companion paired separately over a secure WebSocket, requesting only `WRITE_NOTIFICATION_TOAST`. It sent synthetic text through [the system toast endpoint](https://github.com/home-assistant-libs/aiowebostv/blob/main/aiowebostv/endpoints.py). The TV returned success for both the plain message and the message carrying an app ID and test parameter. Success confirmed delivery to the TV service, not click support.

The original trial used synthetic messages with T3WebOS in the background. The exact viewing source was not recorded. Live TV, HDMI and individual streaming apps still need separate checks. The installed listener subsequently connected to the live shell and the TV accepted its readiness test.

**Recommendation** — Keep notifications informational. Try assigning T3WebOS to a spare [LG Quick Access number](https://www.lg.com/us/simroom/tvs/user-guide/2024/set-up-quick-access-shortcuts) and opening Actions with Blue. Eligibility of a developer-installed app for Quick Access is unverified. Avoid taking over the screen automatically.

## Which options fit the C4?

| Experience | What the platform supports |
| --- | --- |
| Banner while T3WebOS is visible | The app can draw its own UI and take the viewer directly to a thread. |
| Custom overlay over another app, HDMI or live TV | LG [reserves system toasts and alerts for system apps](https://webostv.developer.lge.com/develop/guides/notifications). A web app becomes [hidden and suspended](https://webostv.developer.lge.com/develop/getting-started/app-lifecycle) when another app takes over. |
| System toast from a computer on the same network | [Home Assistant’s LG integration](https://www.home-assistant.io/integrations/webostv/) supports notification delivery from an external controller. [Connect SDK](https://connectsdk.com/en/latest/apis-and/and-webostvservice.html) documents the protected `WRITE_NOTIFICATION_TOAST` capability. The TV controls presentation and timing. Test each input on this firmware. |
| Select a toast to open T3WebOS | Connect SDK documents `showClickableToastForApp`. Its [reference implementation](https://github.com/ConnectSDK/Connect-SDK-Android-Core/blob/master/src/com/connectsdk/service/WebOSTVService.java#L690-L717) passes an app ID and optional parameters. The C4 displayed this variant but the viewer couldn't select it. |
| Open the app separately | [LG’s Application Manager](https://webostv.developer.lge.com/develop/references/application-manager) accepts launch parameters. Handle both initial launch and relaunch. Switching away from the programme should require the viewer to choose it. |
