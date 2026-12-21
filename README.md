# T3WebOS

**Use [T3 Code](https://github.com/pingdotgg/t3code) from the sofa with your LG webOS TV and its remote.**

I made this because I wanted to know how my agents were getting on without going back to my desk. Then I gave each thread a cat. When a run finishes, its cat curls up for a nap.

T3 Code runs on your computer. The TV shows live conversations, groups threads by project and lets you know when an agent needs you. Start in **read-only** mode, or pair for **interactive** access to answer questions, review approvals and steer work from the remote.

[Install on your TV](docs/installation.md) · [Remote guide](docs/guide.md) · [Notifications over other apps](docs/notifications.md)

![Cat Alley with Aristotle, Primrose and the other cats above their project names and thread states](docs/cat-alley.png)

*Screenshots use sample projects and conversations.*

## Would this work in my living room?

You'll need an LG TV with webOS Developer Mode and a computer running T3 Code on the same trusted home network. Keep the computer awake while you watch. The TV connects directly to it.

This is a personal project you install yourself through LG’s Developer Mode. I’ve tested it on a **55-inch LG C4** with webOS TV SDK 9.2.4. If you try another LG model, I’d love to hear how it goes. The [installation guide](docs/installation.md) walks you through the Windows setup, including Node.js 24, the LG CLI and T3’s desktop CLI.

1. Enable network access in T3 Code and register your TV with LG’s developer tools.
2. Build the TV app with your **computer’s** network address and install it on the TV.
3. Pair once. When the TV says **Live**, select a thread and press **OK**.

> [!WARNING]
> T3WebOS sends conversation text, credentials and actions over your local network without encryption. Keep T3 off the public internet. Anyone with the remote can read what’s on screen. With interactive access they can also approve commands and change work. Use read-only access on a shared TV.

## Try it with the remote

| Button | What it does |
| --- | --- |
| **Green** | Open the dashboard gallery. Browse with the arrows, press **OK** to choose or **Back** to cancel. |
| **Red** | Open Threads and read a conversation alongside your project list. |
| **OK → Right → Right** | From a dashboard, peek at a thread, expand the reader, then follow the latest reply as subtitles. |
| **0** | Watch two, three or four conversations at once. Press **0** again to choose the layout and threads. |
| **Blue** | Open Actions for the highlighted thread. Review a request, read a linked sub-agent’s conversation or change the model. |
| **Yellow** | Preview colours, OLED black or light mode. In Cat Alley, press **Green** here to switch on Christmas. |

The strip at the bottom shows what each button does on the current screen. You can also point and click with the Magic Remote, then roll the wheel to scroll.

| Read one thread | Keep an eye on four |
| --- | --- |
| ![Follow showing live subtitles over Deep Water](docs/follow.png) | ![Multi-view showing four conversations](docs/multi.png) |

## Nine ways to watch your agents

![The dashboard gallery with previews of all nine views](docs/gallery.png)

| If you want to… | Try |
| --- | --- |
| See what’s running, waiting or finished | **On duty** shows the crew and recent results. **Cityscape** turns each project into a building and fades the controls away. |
| Leave something playful on the TV | **Cat Alley** gives each thread a cat and linked agents become kittens. In **Deep Water**, a jellyfish surfaces when it needs your input. |
| Spot an agent that needs a decision | **Monaco** sends a car to the pits for Team Radio. **Air Traffic Control** flags flights awaiting clearance. |
| Catch up after a film | **While You Were Away** replays highlights in about 30 seconds. **The Evening Bulletin** puts Aristotle and Primrose behind the news desk. |
| See when work peaked | **The Observatory** plots activity by hour. Filter by project or provider and inspect the threads behind the numbers. |

Want a heads-up while watching something else? The optional [Windows companion](docs/notifications.md) can show a short alert over another app or input. It leaves thread names and message text off the screen. On the C4, open T3WebOS yourself and press **Blue** to respond.

## More help

- [Installation, pairing and troubleshooting](docs/installation.md)
- [Dashboard controls, themes and conversation modes](docs/guide.md)
- [Supported actions and provider limits](docs/interactions.md)
- [Notification choices and quiet hours](docs/notifications.md#notification-catalogue)
- [Development worksheet and testing notes](docs/worksheet.md)

## Credits

Inspired by [T3 G2](https://github.com/xrehpicx/t3-g2). T3WebOS is an independent project, unaffiliated with LG or T3 Tools.

Monaco uses [circuit geometry](https://github.com/bacinger/f1-circuits) by Tomislav Bacinger under the [MIT licence](app/CIRCUIT-LICENSE.txt). [Nunito](https://github.com/google/fonts/tree/main/ofl/nunito) is bundled under the [SIL Open Font License 1.1](app/Nunito-OFL.txt). Optional local weather comes from [Open-Meteo](https://open-meteo.com/).
