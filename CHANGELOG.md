# Changelog

## [0.3.0] - 2026-12-24

### Added

- A title bar of its own: menu, pages, state, settings and window buttons in one row. The sidebar is gone.
  Windows' own title bar can be switched back on.
- Settings open over the window with Ctrl+, and apply at once: 33 themes, the size of the interface, the
  title bar and filling the screen at the start.
- An update that asks github.com for a new version, shows what is new, downloads and checks the file, and
  replaces the program after a click. The question at the start can be switched off.
- Undo for blocking and unblocking, also with Ctrl+Z. Blocking no longer asks first.
- A search for commands and settings (Ctrl+K), a list of all keys (F1), full screen (F11), and a menu on
  the right button for each app.
- A portable copy that runs without being installed, beside the installer.
- The window remembers its size and place.
- A user manual, and the README in Turkish.

### Changed

- The installer is an `.msi` for all users of the PC. If you have 0.2 from the `setup.exe`, uninstall that
  first; settings and blocked apps stay.

### Fixed

- The lists no longer sort a row away from under the pointer, where a click could have switched off another
  app.
- Switching off an app that had updated itself into a new folder, or whose rule was disabled in Windows
  Firewall, said "blocked" but blocked nothing. It now blocks, and switching one version on leaves the
  other one blocked.
- The total of the PC no longer jumps by gigabytes when Wi-Fi comes back after a drop or sleep, and it is
  no longer zero on a PC without a physical adapter (a virtual machine).
- Closing connections stay with their app instead of showing up under "System Idle Process", and ended
  processes without a name leave the list after five minutes.
- Closing netSwitch also ends its trace session in Windows.
- Apps already online when netSwitch starts no longer send a notification each.
- An error is shown when Explorer, Windows Firewall or a link cannot be opened.
- A second start brings a minimized window back, and says so when the running copy does not answer.

## [0.2.2] - 2026-10-22

- A rule name longer than 220 characters ends in a short hash of the whole name, as AppIntBlocker
  and AppIntBlockerGUI now write it, so two programs whose names agree past the cut get their own
  rules.
- Screen readers no longer read "check mark" as part of a chosen filter chip's name.

## [0.2.1] - 2026-10-17

- netSwitch has its own icon: the sidebar's switch with a traffic pulse in its track, in the accent
  on a dark tile. The README shows it too.

## [0.2.0] - 2026-10-16

netSwitch is rebuilt as a network monitor with an internet switch for each app. Firewall rules
stay compatible with AppIntBlocker and AppIntBlockerGUI.

- Traffic per app, live, from Windows' own event traces: download and upload speed, totals since
  start and a chart of the last minute. The overview charts the whole PC over five minutes and
  ranks the busiest apps and hosts.
- Connections with the owning app, host names from the app's DNS lookups or reverse DNS, port and
  service, state and traffic; filters for TCP, UDP and the local network.
- An internet switch for each app that asks first, a Blocked page shared with AppIntBlocker, a
  daily firewall backup before the first change, and protection for programs in the Windows
  folder.
- A notification when an app goes online for the first time.
- A new interface on the Bugra design system, in English and Turkish, with a light and a dark
  theme.
- Removed: the restore point page, the Windows tool shortcuts and the rule editor of 0.1. The
  Windows Firewall console does those better, and the Blocked page opens it.
- CI builds the installers on Windows and runs the system tests there; a version bump on master
  publishes a release.

## [0.1.2] - 2026-02-14

- Fixed duplicate network entries, the administrator checks and the traffic graph.

## [0.1.1] - 2026-02-14

- Interface and network monitor fixes.

## [0.1.0] - 2026-02-02

- First version: a Windows Firewall rule manager with application blocking, a network monitor,
  restore points and shortcuts to Windows network tools.
