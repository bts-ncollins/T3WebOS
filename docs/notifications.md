# Can T3 interrupt a film?

A brief system toast is a realistic experiment with a companion running on the T3 computer. The installed TV app alone cannot post one over another app. Whether a selectable toast can launch this developer-installed app on the C4 is still unverified.

## Which options fit the C4?

| Experience | What the platform supports |
| --- | --- |
| Banner while T3WebOS is visible | The app can draw its own UI and take the viewer directly to a thread. |
| Custom overlay over another app, HDMI or live TV | LG [reserves system toasts and alerts for system apps](https://webostv.developer.lge.com/develop/guides/notifications). A web app becomes [hidden and suspended](https://webostv.developer.lge.com/develop/getting-started/app-lifecycle) when another app takes over. |
| System toast from a computer on the same network | [Home Assistant’s LG integration](https://www.home-assistant.io/integrations/webostv/) supports notification delivery from an external controller. [Connect SDK](https://connectsdk.com/en/latest/apis-and/and-webostvservice.html) documents the protected `WRITE_NOTIFICATION_TOAST` capability. The TV controls presentation and timing. Test each input on this firmware. |
| Select a toast to open T3WebOS | Connect SDK documents `showClickableToastForApp`. Its [reference implementation](https://github.com/ConnectSDK/Connect-SDK-Android-Core/blob/master/src/com/connectsdk/service/WebOSTVService.java#L690-L717) passes an app ID and optional parameters. Current firmware, remote selection, developer-installed targets and parameter delivery all need testing. |
| Open the app separately | [LG’s Application Manager](https://webostv.developer.lge.com/develop/references/application-manager) accepts launch parameters. Handle both initial launch and relaunch. Switching away from the programme should require the viewer to choose it. |

## Recommended experiment

1. Pair a companion on the T3 computer with the TV as a remote controller. This is separate from webOS Developer Mode and the TV’s interactive T3 session. Use a dedicated **read-only** T3 session and keep the controller key on the computer.
2. Send a synthetic plain toast while viewing a broadcast, HDMI and a streaming app. Record whether it appears, whether playback continues and whether the remote can select it. Avoid waking the TV or changing inputs automatically.
3. Repeat with a selectable toast targeting `com.example.t3webos`. Test a cold launch and resume. Verify the app receives a harmless test parameter. A successful network response alone does not establish that anything appeared.
4. If selection works, pass only an opaque thread reference. Validate it against the current open threads and fetch fresh request details before opening Actions. A notification must never approve or send anything. If selection fails, keep plain toasts and open the normal Actions inbox manually.

Start with **“T3 needs your input”**. Omit conversation text, commands, credentials and project names from this shared screen. Suppress settled threads, ignore existing requests on initial connection, deduplicate reconnects by request ID, group bursts and offer quiet hours. Make completion notices optional.

This is an investigation. No notification service, remote-control pairing or background listener is installed.
