# Security

Please report a weakness in private, not as an issue: on GitHub open the **Security** tab of this
repository and choose **Report a vulnerability**. Say what an attacker needs, what they reach and how to
repeat it.

Only the newest release gets fixes.

netSwitch runs with administrator rights, so these matter most:

- It has no server, no telemetry and no update check. The only network traffic of its own is reverse DNS
  lookups through the DNS server of the PC.
- Host names, program names and firewall rule names come from outside and are only shown as text. A way to
  run code or change the firewall with one of them is a weakness.
- It writes and removes only firewall rules whose name starts with `AppBlocker Rule -`, and only after a
  click in its window.
- The installers are not signed. Download them only from this repository's Releases page.
