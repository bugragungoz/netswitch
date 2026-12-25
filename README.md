> [!NOTE]
> **Not used day to day yet.** Every build is tested on a real Windows system, but weeks of use on a home PC
> are still missing. Please [open an issue](https://github.com/bugragungoz/netswitch/issues) if something
> looks wrong.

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
  <a href="https://github.com/bugragungoz/netswitch/releases/latest"><b>Download</b></a> |
  <a href="docs/MANUAL.md">User manual</a> |
  <a href="CHANGELOG.md">Changes</a>
</p>

![The overview page with the download and upload speed of the PC and a chart of the last five minutes](docs/screenshot-overview.png)

netSwitch is a Windows app that measures the traffic of every app on the PC, live, and lists the hosts each
one talks to. One switch cuts an app off the internet with Windows Firewall rules. It installs no driver, and
nothing keeps running after you close it.

## Features

- **Traffic per app:** download and upload speed now, totals since the start, and a chart of the last minute.
- **Connections:** every TCP and UDP connection with its app, host name, port, state and traffic.
- **Internet switch:** two firewall rules block an app at once, and Undo takes them away again.
- **Blocked apps:** one list shared with [AppIntBlocker](https://github.com/bugragungoz/AppIntBlocker) and [AppIntBlockerGUI](https://github.com/bugragungoz/AppIntBlockerGUI).
- **New apps:** a Windows notification when an app goes online for the first time.
- **Firewall backup:** the whole firewall is saved before the first change of each day.
- **Protected programs:** what is in the Windows folder cannot be switched off.
- **Themes:** 33 of them, from light paper to an oscilloscope screen.
- **Updates:** netSwitch says when there is a new version and installs it after a click.

![An app is switched off, taken back with Undo, and another one is blocked and unblocked on the Blocked page](docs/demo-switch.gif)

| Connections | Settings |
|---|---|
| ![The list of connections with hosts, ports and speeds in the light theme](docs/screenshot-connections.png) | ![The settings window with the theme pictures](docs/screenshot-settings.png) |

The pictures show made-up apps and addresses.

## Installation

You need Windows 10 or 11 (64-bit) and an administrator account.

1. Download `netSwitch-X.Y.Z-x64.msi` from
   [Releases](https://github.com/bugragungoz/netswitch/releases/latest). `netSwitch-X.Y.Z.exe` is the same
   program without installation.
2. Run it. The file is not signed, so Windows SmartScreen may warn: choose **More info**, then **Run anyway**.
3. Start netSwitch and answer **Yes** when Windows asks for administrator rights. Reading traffic per app and
   changing the firewall both need them.

If you have version 0.2 from the `setup.exe`, uninstall it first. Settings and blocked apps stay.

## How it was made

netSwitch is written in Rust with [Tauri](https://tauri.app), and its interface in TypeScript with
[Preact](https://preactjs.com). Traffic comes from Event Tracing for Windows through
[ferrisetw](https://github.com/n4r1b/ferrisetw), connections and firewall rules from the Windows APIs through the
[windows](https://github.com/microsoft/windows-rs) crate.

The first version was developed with assistance from AI models: Claude Opus 4.5 and Gemini 3 Pro. It was later
rebuilt with Claude Opus 5.5.

Thanks to [Sniffnet](https://github.com/GyulyVGC/sniffnet) for the idea of several features (no code is shared), to
the makers of [Geist](https://vercel.com/font) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) (SIL Open
Font License), of the GitHub mark from [Primer Octicons](https://github.com/primer/octicons) (MIT), and of the
[themes](docs/THEMES.md).

## License

[MIT](LICENSE)
