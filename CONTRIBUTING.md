# Contributing

Thank you for helping. This file says how to set the project up and what every change must keep true.

## Setup

[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) has the tools, the commands and how the parts fit together. Run
`npm run verify` and the Rust tests before every commit, `npm run test:ui` when the interface changed, and
`npm run test:app` on Windows when the shell or the Windows code changed. `test:app` adds firewall rules for its
own probe program and removes them again; it needs the internet and Windows Firewall switched on.

## Rules every change keeps

- **The firewall is somebody's PC.** Only rules whose name starts with `AppBlocker Rule -` are written or
  removed. Programs in the Windows folder are never blocked.
- **Rule names match AppIntBlocker** (`crates/netswitch-core/src/rules.rs`), so the three apps see each
  other's blocks. Names hold no folder: compare programs, not names.
- **Counting lives in the core** and gets the time and the readings passed in, so it is tested on any
  system. Windows calls stay in `crates/netswitch-core/src/windows`.
- **A failure is shown, not swallowed**: in the status bar for a reading, in a notice for a click.
- **Undo instead of a question.** Ask only before what cannot be taken back, with `confirm()` from
  `src/state/dialogs.ts`, never `window.confirm`, `alert` or `prompt`.
- **Nothing jumps.** A list that sorts itself keeps its rows while the pointer is on it (`src/lib/steady.ts`).
- **Design system.** Bugra: colors only from the themes in `src/styles/themes.css`, whose names never change, pills, borders rather than shadows except on
  floating layers, a 2 px focus ring, no all-caps labels, no emoji. Pieces Bugra lacks are marked
  "(added)" and listed in `docs/design/ADDED.md`.
- **Every visible text** goes through `t()`, with its key in both `src/locales/en.json` and `tr.json`.
- **A fix comes with a test** that fails without it.
- **Commits.** One topic each, an imperative subject, a body that says why.

## Releasing

Raise the version in `package.json`, `Cargo.toml` and `src-tauri/tauri.conf.json` (`npm run
check:versions` compares them), add its section to `CHANGELOG.md` (`## [X.Y.Z] - date`, which the update in the app
reads), and refresh the pictures with `npm run
shots`. A push to `master` with a version that has no release yet publishes one, after all tests passed: `netSwitch-X.Y.Z-x64.msi` and `netSwitch-X.Y.Z.exe`.
