<p align="center">
  <img src="docs/design/icon.svg" width="96" alt="netSwitch icon: a switch with a traffic pulse in its track">
</p>

<h1 align="center">netSwitch</h1>
<p align="center"><b>See which apps use your network, and switch them off.</b></p>

<p align="center">
  <b>English</b> |
  <a href="README.tr.md">Türkçe</a>
</p>

<p align="center">
  <a href="https://github.com/bugragungoz/netswitch/releases/latest"><b>Download the Windows installer</b></a> |
  <a href="CHANGELOG.md">Changelog</a> |
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

![The overview: download and upload speed of the PC, the busiest apps and hosts](docs/images/overview.png)

netSwitch is a Windows app that measures the traffic of every app on the PC, live, lists the hosts
each one talks to, and blocks an app's internet with one switch, using Windows Firewall rules. It
installs no driver, and nothing keeps running after you close it.

> [!NOTE]
> **Not used day to day yet.** Every build is tested on a real Windows system: the app opens, a
> program is switched off and really goes offline, and the installer installs and uninstalls. Weeks
> of use on a home PC are still missing. [What is tested](#what-is-tested) has the details; please
> [open an issue](https://github.com/bugragungoz/netswitch/issues) if something looks wrong.

## Features

- **Traffic per app.** Download and upload speed of each app right now, what it moved since
  netSwitch started, and a chart of the last minute. The overview charts the whole PC over the last
  five minutes and ranks the busiest apps and hosts.
- **Connections.** Every TCP and UDP connection, with the app, the host name, the port and its
  service, the state and the traffic. Filter by protocol, hide the local network, or search.
- **An internet switch for each app.** Switching an app off adds two Windows Firewall rules for
  its program, inbound and outbound. It asks first, and switching on removes them again.
- **Blocked apps.** Everything blocked by netSwitch,
  [AppIntBlocker](https://github.com/bugragungoz/AppIntBlocker) or
  [AppIntBlockerGUI](https://github.com/bugragungoz/AppIntBlockerGUI): the three use the same rule
  names, so a block made with one shows up in the others and can be lifted from any of them.
- **New apps.** A Windows notification when an app that was not online at the start reaches the
  internet for the first time.
- **Safety.** A backup of the whole firewall before the first change of each day, a button for a
  backup at any time, and programs inside the Windows folder (such as `svchost.exe`, which carries
  traffic for many services) cannot be switched off.
- **Yours to set.** English and Turkish, light and dark theme, speeds in bytes or bits.

| Apps | Connections |
|---|---|
| ![The Apps page with the panel of one app open](docs/images/apps.png) | ![The Connections page in the light theme](docs/images/connections.png) |

The pictures show the built-in demo with made-up apps and addresses.

## Install

You need Windows 10 or 11 and an administrator account.

1. Download `netSwitch_<version>_x64-setup.exe` (or the `.msi`) from
   [Releases](https://github.com/bugragungoz/netswitch/releases/latest).
2. Run it. The installer is not signed, so Windows SmartScreen may warn about it first: choose
   **More info**, then **Run anyway**.
3. Start netSwitch and answer **Yes** when Windows asks for administrator rights. Reading traffic per
   app and changing firewall rules both need them.

## First use

1. Open **Apps** and start something that downloads. It moves to the top of the list.
2. Turn its switch off and confirm. The app stays open, without internet.
3. Turn the switch on again, there or on the **Blocked** page.

**Blocks stay when you close or uninstall netSwitch**, because they are ordinary Windows Firewall
rules. Lift them on the **Blocked** page first, or later in Windows Firewall, where their names start
with `AppBlocker Rule -`.

## How it works

- **Traffic** comes from Windows itself, through Event Tracing for Windows: the
  `Microsoft-Windows-Kernel-Network` provider reports every TCP and UDP send and receive with the
  process and both addresses. No driver or packet capture is installed. If the trace cannot start,
  netSwitch says so and shows the adapters' totals and the open connections only.
- **Host names** come from the app's own DNS lookups (the `Microsoft-Windows-DNS-Client`
  provider), so a connection shows the name the app asked for. Addresses without one are looked up
  with reverse DNS, which asks your DNS server.
- **Connections** come from the TCP and UDP tables of the IP Helper API, which also say which
  process owns each one, and the **adapter totals** from the counters of the physical adapters.
- **Blocking** uses the Windows Firewall API. Rules are named like AppIntBlocker names them:
  `AppBlocker Rule -<app> - <file> (Inbound)` and `(Outbound)`. A rule matches the program that
  opens a connection, so an app that goes online through another program (an updater, a browser it
  opens) needs that program blocked too.
- Backups are saved in `Documents\netSwitch\Backups`. To restore one, run this as administrator
  with the path of your backup. It replaces all current firewall rules with the backed-up ones:

  ```powershell
  netsh advfirewall import "C:\Users\you\Documents\netSwitch\Backups\FirewallBackup-20261016-101500.wfw"
  ```

Nothing leaves the PC except those reverse DNS lookups: no account, no telemetry, no update check.
Settings are kept in `%APPDATA%\com.croxz.netswitch`.

## Limits

- **An app that updates itself into a new folder** (such as Discord) is a new program to the firewall.
  Switch it off again after the update.
- **A block needs Windows Firewall to be on.** If another security product replaces it, the rules have
  no effect.
- **Programs that live for a second** can end before netSwitch reads their name. They show up as
  "Process 1234" and leave the list after five quiet minutes.
- **Totals start at zero** each time netSwitch starts; there is no history over days.
- With a VPN, connections belong to their app as usual, and the total of the PC also counts what the
  VPN itself adds.

## What is tested

| Part | How |
|---|---|
| Counting, rule names, table and event parsing | Unit tests of the Rust core, on every change |
| The interface | Unit tests, and every page in Chromium with the demo data |
| Traffic, DNS names, adapters, firewall rules | System tests against real Windows, as administrator |
| The whole app | It runs on Windows in WebView2: a download shows up under its program, the switch cuts that program off and gives it back, settings survive a restart |
| The installer (`.exe`) | Installed, opened, closed and uninstalled on Windows |
| **Not tested** | The `.msi` beyond building it, a PC with a VPN or another firewall, sleep and wake, Windows notifications on screen, days of use |

Windows here is the Windows Server system of GitHub's build machines, not a home edition of Windows 10
or 11.

## Development

You need [Node.js](https://nodejs.org) 22.22.2 or newer, [Rust](https://rustup.rs) and, on Windows, the
[Tauri prerequisites](https://tauri.app/start/prerequisites/).

```bash
npm ci                 # install
npm run dev            # the app, with live reload
npm run dev:web        # the interface alone in a browser, with made-up data
npm run verify         # versions, locales, lint, colors, types and unit tests
cargo test --workspace # the Rust core and shell
npm run test:ui        # the built interface in Chromium
npm run test:app       # Windows, as administrator: the real app blocks a real program
npm run shots          # the screenshots above
npm run icons          # the Windows icons from docs/design/icon.svg
npm run build          # the installers (on Windows)
```

The system tests in `crates/netswitch-core/tests/windows_system.rs` read real traffic and add and
remove firewall rules for a program that does not exist. They run in CI; to run them yourself, use
an administrator terminal on Windows:
`cargo test -p netswitch-core --test windows_system -- --include-ignored --test-threads 1`.

| Part | What |
|---|---|
| `crates/netswitch-core` | Turns the system's reports into numbers, and reads and writes the firewall rules. |
| `src-tauri` | The [Tauri](https://tauri.app) shell: the window, the monitor thread, settings. |
| `src` | The interface: TypeScript, [Preact](https://preactjs.com), the Bugra design system ([additions](docs/design/ADDED.md)). |
| `tests` | The interface in Chromium (`ui`) and the real app on Windows (`app`). |

[CONTRIBUTING.md](CONTRIBUTING.md) has the rules a change keeps, [SECURITY.md](SECURITY.md) how to
report a weakness.

## Credits

- [Sniffnet](https://github.com/GyulyVGC/sniffnet) gave the idea for several features: traffic per
  app, host names, the busiest hosts and notifications. netSwitch shares no code with it.
- [Geist](https://vercel.com/font) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/), both
  under the SIL Open Font License.
- The GitHub mark is from [Primer Octicons](https://github.com/primer/octicons) (MIT).
- [ferrisetw](https://github.com/n4r1b/ferrisetw) for the event traces and the
  [windows](https://github.com/microsoft/windows-rs) crate for the system APIs.

## License

[MIT](LICENSE)

The first version was developed with assistance from AI models: Claude Opus 4.5 and Gemini 3 Pro.

It was later rebuilt with Claude Opus 5.5.
