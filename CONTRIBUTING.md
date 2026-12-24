# Contributing

Thank you for helping. This file says how to set the project up and what every change must keep true.

## Setup

Node.js 22.22.2 or newer and Rust stable. On Linux the Tauri shell needs `libwebkit2gtk-4.1-dev
libayatana-appindicator3-dev librsvg2-dev`; it opens there too, but measures nothing.

```bash
npm ci
npm run dev            # the app (on Windows, in an administrator terminal)
npm run dev:web        # the interface alone, with made-up data
npm run verify         # versions, locales, lint, colors, types, unit tests
cargo test --workspace
npm run test:ui        # needs a Chromium: CHROMIUM_PATH or `npx playwright-core install chromium`
npm run test:app       # Windows, as administrator: builds a test version and drives the real app
```

Run `npm run verify` and the Rust tests before every commit, `npm run test:ui` when the interface changed
and `npm run test:app` when the shell or the Windows code changed. `test:app` adds firewall rules for its
own probe program and removes them again; it needs the internet and Windows Firewall switched on.

The Windows code can be checked from Linux: `cargo clippy --workspace --target x86_64-pc-windows-gnu`
(with `mingw-w64` and that Rust target installed).

## Rules every change keeps

- **The firewall is somebody's PC.** Only rules whose name starts with `AppBlocker Rule -` are written or
  removed. Programs in the Windows folder are never blocked.
- **Rule names match AppIntBlocker** (`crates/netswitch-core/src/rules.rs`), so the three apps see each
  other's blocks. Names hold no folder: compare programs, not names.
- **Counting lives in the core** and gets the time and the readings passed in, so it is tested on any
  system. Windows calls stay in `crates/netswitch-core/src/windows`.
- **A failure is shown, not swallowed**: in the status bar for a reading, in a notice for a click.
- **Never `window.confirm`, `alert` or `prompt`.** Ask with `confirm()` from `src/state/dialogs.ts`.
- **Design system.** Bugra: colors only from the tokens, pills, borders rather than shadows except on
  floating layers, a 2 px focus ring, no all-caps labels, no emoji. Pieces Bugra lacks are marked
  "(added)" and listed in `docs/design/ADDED.md`.
- **Every visible text** goes through `t()`, with its key in both `src/locales/en.json` and `tr.json`.
- **A fix comes with a test** that fails without it.
- **Commits.** One topic each, an imperative subject, a body that says why.

## Releasing

Raise the version in `package.json`, `Cargo.toml` and `src-tauri/tauri.conf.json` (`npm run
check:versions` compares them), add its section to `CHANGELOG.md`, and refresh the pictures with `npm run
shots`. A push to `master` with a version that has no release yet publishes one, after all tests passed.
