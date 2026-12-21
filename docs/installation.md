# Install T3WebOS on an LG TV

[Home](../README.md) · [Remote guide](guide.md) · [Optional Windows notifications](notifications.md)

These steps use PowerShell on the Windows computer running T3 Code. You’ll build a small webOS app package (an IPK), install it on your TV and pair it with T3 Code. The TV connects directly to T3. The notification companion is optional.

> [!WARNING]
> Use a trusted private network. HTTP and WebSocket traffic between the TV and T3 is unencrypted, including pairing credentials, messages and commands. Keep T3 off the public internet. Choose read-only access first, especially if other people use your TV.

## 1. Prepare the computer

Install [Git](https://git-scm.com/downloads), [Node.js 24](https://nodejs.org/en/download), [PowerShell 7](https://github.com/PowerShell/PowerShell/releases) and [T3 Code](https://github.com/pingdotgg/t3code). The app uses T3 orchestration protocol 2. See the [tested T3 version](interactions.md).

Open T3 Code and enable **Settings → Sharing & access → Network access**. Let the desktop app restart. Note the LAN address and port from [T3’s network settings](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md). Keep T3 running.

Open PowerShell and check that the T3 desktop CLI is available. Then install [LG’s webOS CLI](https://webostv.developer.lge.com/develop/tools/cli-installation) and select the TV profile.

```powershell
t3.cmd auth pairing create --help
npm install -g @webos-tools/cli
ares-config --profile tv
git clone https://github.com/bts-ncollins/T3WebOS.git
Set-Location T3WebOS
```

The T3WebOS build uses Node’s built-in modules. You can skip a project-level npm install.

## 2. Connect LG’s tools to the TV

Use [LG’s Developer Mode guide](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app) to install the Developer Mode app on the TV, sign in with an LG developer account and enable **Dev Mode Status**. After the reboot, open Developer Mode again.

Run `ares-setup-device`, choose **add** and enter the TV’s IP address. These examples use the alias `myTV`, port `9922` and user `prisoner`. If you already registered the TV, substitute your existing alias throughout.

Enable **Key Server** in Developer Mode, then run the following commands. Enter the passphrase shown on the TV when prompted.

```powershell
ares-novacom -d myTV --getkey
ares-device -i -d myTV
```

Check that the model shown is your TV. This pairs LG’s installation tools. You’ll pair T3 Code separately in step 4.

## 3. Build and launch

Use the **computer’s LAN IPv4 address and T3 port** here. Replace `192.0.2.40:3773` with your own value. Omit `http://`, paths and trailing slashes. If you want to personalise the greeting or weather, see [optional settings](#optional-settings) before building.

```powershell
'192.0.2.40:3773' | Set-Content server.local.txt -Encoding ascii
node scripts/build.mjs
ares-package --check dist/app
ares-package dist/app -o dist
$version = (Get-Content app/appinfo.json -Raw | ConvertFrom-Json).version
ares-install -d myTV "dist/com.example.t3webos_${version}_all.ipk"
ares-launch -d myTV com.example.t3webos
ares-inspect -d myTV com.example.t3webos
```

Leave the inspector running and the app visible on the TV. The inspector prints a localhost URL. Copy its **port number** for step 4.

## 4. Pair with T3 Code

Open another PowerShell window in the T3WebOS folder. Replace `PORT` with the inspector port. This is different from the T3 server port and the TV’s developer port.

**Read-only** lets you watch threads and linked conversations. Start here on a shared screen.

```powershell
node scripts/tv.mjs PORT pair
```

**Interactive** also lets anyone with the remote send instructions, approve commands and stop work. To choose this mode instead, run the following pairing command.

```powershell
node scripts/tv.mjs PORT pair-interactive
```

Choose just one mode. The helper gets a short-lived pairing code from T3 and enters it for you. Once the TV connects, check the result.

```powershell
node scripts/tv.mjs PORT
```

Look for `paired: true` and `shellState: 'Live'`. The `interactive` flag should match your choice. Stop the inspector with Ctrl+C. Open a project with **Red**, select a thread and press **OK**. The TV remembers the session.

Read-only requests `orchestration:read`. Interactive adds `orchestration:operate`. The app rejects broader credentials. To change modes, open **Blue → TV session → Forget this TV session** and repeat the inspector and pairing steps. Revoke the old session in T3 Code to invalidate it on the server.

## Optional settings

Create only the files you want in the repository root. Rebuild and reinstall after changes. Git ignores these files, but the generated IPK contains your settings. Keep your IPK private.

| File | Contents |
| --- | --- |
| `.env.name` | Your first name in plain text, for example `Alex`. The Evening Bulletin opens with “Good evening” if omitted. |
| `.env.weather` | A JSON object such as `{"latitude":51.51,"longitude":-0.13,"timezone":"Europe/London"}`. Cat Alley sends the configured location to [Open-Meteo](https://open-meteo.com/en/docs) for weather and daylight times. Without this file the scene uses the TV clock and simulated weather. |
| `.env.rates` | A JSON object mapping exact model names to USD rates per million tokens. See [The Observatory](guide.md#nine-dashboards) for the rate order and limits. |

Save these files as UTF-8. The Windows build uses a local US English desktop voice when available to generate offline narration. Press **1** on the Bulletin to turn narration on. The feature also works with a local English browser voice.

## Troubleshooting and updates

| What you see | What to check |
| --- | --- |
| `t3.cmd` is missing | Open the desktop app, check the T3 CLI is installed and on your PATH, then reopen PowerShell. |
| The LG CLI cannot reach your TV | Reopen Developer Mode, check the remaining session time, verify the TV address and repeat step 2. |
| The pairing screen stays open | Keep T3WebOS in the foreground. Check the inspector port, T3 network access, the computer’s LAN address and local firewall rules for the private network. |
| The TV connects but Actions are locked | Check the `interactive` flag. A read-only session must be forgotten before pairing for interactions. |
| Some work is missing | T3 can omit archived threads, idle agents and older settled work. Recaps and analytics use the recent history T3 makes available. |

To update, run `git pull --ff-only` in the repository and repeat step 3 from `node scripts/build.mjs` through `ares-launch`. The same steps apply after editing your local settings or changing the computer’s address. Only repeat pairing if the TV has lost its session or you want to change access.

## Development checks

Run `node --test tests/*.test.mjs`. Browser checks use sample data and look for Chrome in the standard Windows installation folder. Set `CHROME_PATH` if yours is elsewhere. The [notification companion guide](notifications.md) covers its separate Python and PowerShell tests.
