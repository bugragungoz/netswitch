# Development

You need [Node.js](https://nodejs.org) 22.22.2 or newer, [Rust](https://rustup.rs) and, on Windows, the
[Tauri prerequisites](https://tauri.app/start/prerequisites/).

```bash
npm ci                 # install
npm run dev            # the app, with live reload (Windows: in an administrator terminal)
npm run dev:web        # the interface alone in a browser, with made-up data
npm run verify         # versions, locales, lint, colours, types and unit tests
cargo test --workspace # the Rust core and shell
npm run test:ui        # the built interface in Chromium (CHROMIUM_PATH picks one)
npm run test:app       # Windows, administrator: the real app blocks a real program
npm run test:window    # Windows, administrator: the window under a real mouse; after build:test
npm run test:update    # Windows, administrator: the portable copy updates itself; after build:test
npm run shots          # the pictures and the GIF in docs (needs ffmpeg)
npm run icons          # the Windows icons from docs/design/icon.svg
npm run build          # the installer (on Windows)
```

`npm run dev:web` takes `?update=new`, `?update=corrupt` and `?update=offline` to play an update.

The system tests in `crates/netswitch-core/tests/windows_system.rs` read real traffic and add and remove
firewall rules for a program that does not exist. They run in CI; to run them yourself, use an
administrator terminal on Windows:
`cargo test -p netswitch-core --test windows_system -- --include-ignored --test-threads 1`.

The Windows code can be checked from Linux with `mingw-w64` and that Rust target installed:
`cargo clippy --workspace --all-targets --target x86_64-pc-windows-gnu`.

| Part | What |
|---|---|
| `crates/netswitch-core` | Turns the system's reports into numbers, reads and writes the firewall rules, and holds the rules of the update. |
| `src-tauri` | The [Tauri](https://tauri.app) shell: the window, the monitor thread, settings, the update. |
| `src` | The interface: TypeScript, [Preact](https://preactjs.com), the Bugra design system ([additions](design/ADDED.md)). |
| `src/styles/themes.css`, `themes.json` | The themes, copied as they are from the shared collection; colour names never change. |
| `tests` | The interface in Chromium (`ui`) and the real app on Windows (`app`). |

## How it works

- **Traffic** comes from Event Tracing for Windows: the `Microsoft-Windows-Kernel-Network` provider reports
  every TCP and UDP send and receive with the process and both addresses. No driver is installed. If the
  trace cannot start, netSwitch shows the adapters' totals and the open connections only, and says so.
- **Host names** come from the apps' own DNS lookups (`Microsoft-Windows-DNS-Client`), else reverse DNS.
- **Connections** come from the TCP and UDP tables of the IP Helper API, the **totals** from the counters of
  the physical adapters.
- **Blocking** uses the Windows Firewall API: `AppBlocker Rule -<app> - <file> (Inbound)` and `(Outbound)`,
  named as AppIntBlocker names them.
- **The update** asks the GitHub API for the latest release with Windows' own `curl.exe`, picks the `.msi`
  for an installed copy (one with `LICENSE.txt` beside it) or the `.exe` for a portable one, and compares
  its SHA-256 with GitHub's. A copy of netSwitch then runs `msiexec`, or the portable file is swapped.

## What is tested

| Part | How |
|---|---|
| Counting, rule names, table and event parsing, versions, file checks | Unit tests of the Rust core |
| The interface | Unit tests, and Chromium with the demo data: every page, undo, settings, update, all 33 themes for contrast, and four window sizes down to 640 x 400 |
| Traffic, DNS names, adapters, firewall rules | System tests on Windows, as administrator |
| The whole app | On Windows in WebView2: a download shows up under its program, the switch cuts it off and gives it back, settings survive a restart |
| The window | On Windows with a real mouse and keyboard: moving, resizing, snapping, full screen, closing from the corner, second start |
| The update | On Windows against a local server: portable and installed copy, a damaged file, a refused installer, no connection |
| The two release files | On Windows: installed, opened, closed, uninstalled; the portable copy opened and closed |
| **Not tested** | A home edition of Windows 10 or 11 (CI has Windows Server), a VPN or another firewall, sleep and wake, several screens, notifications on screen, days of use |
