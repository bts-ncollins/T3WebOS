# Can T3 interrupt a film?

**Plain toasts work over other content on the tested LG C4.** The viewer confirmed the notification was visible with T3WebOS in the background. The clickable variant appeared but could not be selected. T3WebOS remained hidden and recorded no relaunch event or launch parameter.

## C4 trial · 20 December 2026

Tested with T3WebOS 0.6.0 and webOS TV SDK 9.2.4. A Windows companion paired separately over a secure WebSocket, requesting only `WRITE_NOTIFICATION_TOAST`. It sent synthetic text through [the system toast endpoint](https://github.com/home-assistant-libs/aiowebostv/blob/main/aiowebostv/endpoints.py). The TV returned success for both the plain message and the message carrying an app ID and test parameter. Success confirmed delivery to the TV service, not click support.

The exact viewing source was not recorded. Live TV, HDMI and individual streaming apps still need separate checks. No real thread content was sent and no always-on listener was installed.

**Recommendation** — Keep notifications informational. Try assigning T3WebOS to a spare [LG Quick Access number](https://www.lg.com/us/simroom/tvs/user-guide/2024/set-up-quick-access-shortcuts) and opening Actions with Blue. Eligibility of a developer-installed app for Quick Access is unverified. Avoid taking over the screen automatically.

## Which options fit the C4?

| Experience | What the platform supports |
| --- | --- |
| Banner while T3WebOS is visible | The app can draw its own UI and take the viewer directly to a thread. |
| Custom overlay over another app, HDMI or live TV | LG [reserves system toasts and alerts for system apps](https://webostv.developer.lge.com/develop/guides/notifications). A web app becomes [hidden and suspended](https://webostv.developer.lge.com/develop/getting-started/app-lifecycle) when another app takes over. |
| System toast from a computer on the same network | [Home Assistant’s LG integration](https://www.home-assistant.io/integrations/webostv/) supports notification delivery from an external controller. [Connect SDK](https://connectsdk.com/en/latest/apis-and/and-webostvservice.html) documents the protected `WRITE_NOTIFICATION_TOAST` capability. The TV controls presentation and timing. Test each input on this firmware. |
| Select a toast to open T3WebOS | Connect SDK documents `showClickableToastForApp`. Its [reference implementation](https://github.com/ConnectSDK/Connect-SDK-Android-Core/blob/master/src/com/connectsdk/service/WebOSTVService.java#L690-L717) passes an app ID and optional parameters. Current firmware, remote selection, developer-installed targets and parameter delivery all need testing. |
| Open the app separately | [LG’s Application Manager](https://webostv.developer.lge.com/develop/references/application-manager) accepts launch parameters. Handle both initial launch and relaunch. Switching away from the programme should require the viewer to choose it. |

## Reproducing the experiment

1. Pair a companion on the T3 computer with the TV as a remote controller. This is separate from webOS Developer Mode and the TV’s interactive T3 session. Use a dedicated **read-only** T3 session and keep the controller key on the computer.
2. Send a synthetic plain toast while viewing a broadcast, HDMI and a streaming app. Record whether it appears, whether playback continues and whether the remote can select it. Avoid waking the TV or changing inputs automatically.
3. Repeat with a selectable toast targeting `com.example.t3webos`. Test a cold launch and resume. Verify the app receives a harmless test parameter. A successful network response alone does not establish that anything appeared.
4. If selection works, pass only an opaque thread reference. Validate it against the current open threads and fetch fresh request details before opening Actions. A notification must never approve or send anything. If selection fails, keep plain toasts and open the normal Actions inbox manually.

Start with **“T3 needs your input”**. Omit conversation text, commands, credentials and project names from this shared screen. Suppress settled threads, ignore existing requests on initial connection, deduplicate reconnects by request ID, group bursts and offer quiet hours. Make completion notices optional.

The controller pairing is independent of the TV’s access to T3. The trial saved the controller key using Windows user encryption outside the project. It did not grant access to T3 conversations or enable live alerts.
