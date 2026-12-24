# Mouse, keyboard and window rectangles for tests/app/window.mjs. Reads one command per line, answers
# with one line of JSON. Coordinates are physical pixels.
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class Desk {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  delegate bool Each(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern bool EnumWindows(Each e, IntPtr p);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h, ref POINT p);
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] static extern bool SystemParametersInfo(int a, int b, out RECT r, int c);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern void mouse_event(uint f, int x, int y, uint d, UIntPtr e);
  [DllImport("user32.dll")] static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
  public static IntPtr Find(uint pid) {
    IntPtr found = IntPtr.Zero;
    EnumWindows((h, p) => {
      uint owner; GetWindowThreadProcessId(h, out owner);
      var title = new StringBuilder(200); GetWindowText(h, title, 200);
      if (owner == pid && title.ToString() == "netSwitch test") { found = h; return false; }
      return true;
    }, IntPtr.Zero);
    return found;
  }
  public static string Info(uint pid) {
    IntPtr h = Find(pid);
    RECT w, c, a; POINT o = new POINT();
    GetWindowRect(h, out w); GetClientRect(h, out c); ClientToScreen(h, ref o);
    SystemParametersInfo(0x30, 0, out a, 0);
    return "{\"found\":" + (h != IntPtr.Zero ? "true" : "false")
      + ",\"window\":[" + w.L + "," + w.T + "," + w.R + "," + w.B + "]"
      + ",\"client\":[" + o.X + "," + o.Y + "," + (o.X + c.R) + "," + (o.Y + c.B) + "]"
      + ",\"work\":[" + a.L + "," + a.T + "," + a.R + "," + a.B + "]"
      + ",\"screen\":[0,0," + GetSystemMetrics(0) + "," + GetSystemMetrics(1) + "]"
      + ",\"maximized\":" + (IsZoomed(h) ? "true" : "false")
      + ",\"minimized\":" + (IsIconic(h) ? "true" : "false")
      + ",\"front\":" + (GetForegroundWindow() == h ? "true" : "false") + "}";
  }
  public static void Move(int x, int y) { SetCursorPos(x, y); mouse_event(1, 0, 0, 0, UIntPtr.Zero); }
  public static void Button(bool down) { mouse_event(down ? 2u : 4u, 0, 0, 0, UIntPtr.Zero); }
  public static void Key(byte k, bool down) { keybd_event(k, 0, (down ? 0u : 2u) | (k == 0x5B || (k >= 0x25 && k <= 0x28) ? 1u : 0u), UIntPtr.Zero); }
}
'@
[Desk]::SetProcessDPIAware() | Out-Null
[Console]::Out.WriteLine('ready')
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $w = $line.Split(' ')
  $answer = '{}'
  switch ($w[0]) {
    'info' { $answer = [Desk]::Info([uint32]$w[1]) }
    'move' { [Desk]::Move([int]$w[1], [int]$w[2]) }
    'down' { [Desk]::Button($true) }
    'up' { [Desk]::Button($false) }
    'keydown' { [Desk]::Key([byte]$w[1], $true) }
    'keyup' { [Desk]::Key([byte]$w[1], $false) }
    'shot' {
      Add-Type -AssemblyName System.Drawing, System.Windows.Forms
      $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
      $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
      [System.Drawing.Graphics]::FromImage($bmp).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
      $bmp.Save(($line.Substring(5)))
    }
  }
  [Console]::Out.WriteLine($answer)
}
