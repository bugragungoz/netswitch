# netSwitch user manual

[Türkçe](MANUAL.tr.md)

## First steps

1. Start netSwitch and answer **Yes** when Windows asks for administrator rights. Reading traffic per app
   and changing firewall rules both need them.
2. Open **Apps** and start something that downloads. It moves to the top of the list.
3. Turn its switch off. The app stays open, without internet. **Undo** in the notice, Ctrl+Z or the switch
   gives it back.

**Blocks stay when you close or uninstall netSwitch**, because they are ordinary Windows Firewall rules. Lift
them on the **Blocked** page first, or later in Windows Firewall, where their names start with
`AppBlocker Rule -`.

## The pages

- **Overview**: the speed of the whole PC, the last five minutes, and the busiest apps and hosts.
- **Apps**: every app that used the network since netSwitch started. Click a row for its panel: the last
  minute, its hosts and its file. A right click has the same commands. While the pointer is on the list, rows
  keep their place.
- **Connections**: every TCP and UDP connection with its app, host, port and state. Filter by protocol, hide
  the local network, or search.
- **Blocked**: everything blocked by netSwitch, AppIntBlocker or AppIntBlockerGUI. They share the same rules.
  netSwitch asks before it lifts what it could not bring back exactly.

Programs in the Windows folder (such as `svchost.exe`, which carries the traffic of many services) cannot be
switched off. "No program" means Windows does not name a file for that traffic.

## Settings

Ctrl+, or the button beside the window buttons. Every change applies at once.

- **Appearance**: theme, size of the interface, netSwitch's own title bar or that of Windows, filling the
  screen at the start, language, bytes or bits.
- **Network**: a notification when an app goes online for the first time, and the daily firewall backup.
- **About**: version, update and keys.

## Updates

netSwitch asks github.com for a new version when it starts, and the status bar says when there is one. Click
it to read what is new. Nothing is downloaded or installed before you click. The question at the start can be
switched off in **Settings > About**.

An installed copy runs the new installer. A portable copy puts the new file in its place and keeps the old one
beside it as `netSwitch-<version>.exe`.

## Firewall backups

Before the first change of each day the whole firewall is saved in `Documents\netSwitch\Backups`. To restore
one, run this as administrator with the path of your backup. It replaces all current rules:

```powershell
netsh advfirewall import "C:\Users\you\Documents\netSwitch\Backups\FirewallBackup-20261016-101500.wfw"
```

## Limits

- **An app that updates itself into a new folder** (such as Discord) is a new program to the firewall. Switch
  it off again after the update.
- **A block needs Windows Firewall to be on.** If another security product replaces it, rules have no effect.
- A rule matches the program that opens a connection. An app that goes online through another program (an
  updater, a browser) needs that program blocked too.
- **Programs that live for a second** can end before their name is read. They show up as "Process 1234" and
  leave the list after five quiet minutes.
- **Totals start at zero** each time netSwitch starts.
- With a VPN the total of the PC also counts what the VPN itself adds.

## When something is wrong

- **"Totals only" in the title bar**: Windows did not allow the traffic trace; the status bar has the reason.
  Close other network monitors and start netSwitch again.
- **"already running but does not answer"**: end netSwitch in Task Manager and start it again.
- Settings are in `%APPDATA%\com.croxz.netswitch`. Delete the folder to start fresh; blocks stay.

## Keys

| Key | What it does |
|---|---|
| Ctrl+K | Find a command or a setting |
| Ctrl+1 to Ctrl+4 | Overview, Apps, Connections, Blocked |
| Ctrl+F | Search on this page |
| Ctrl+Z | Undo the last change |
| Ctrl+, | Settings |
| Ctrl and + - 0 | Interface size: larger, smaller, 100 % |
| F11 | Full screen |
| F1 | All keys |
| Esc | Close what is on top |
