# The two files of a release, on a fresh Windows (CI). The installer installs silently, the installed app
# opens its window and measures, closing it ends the trace session, and Windows uninstalls it again. The
# portable file opens and measures without being installed.
param([string]$Folder = 'release')
$ErrorActionPreference = 'Stop'

function Install([string]$action, [string]$msi) {
  $p = Start-Process msiexec -ArgumentList "$action `"$msi`" /qn /norestart" -Wait -PassThru
  if ($p.ExitCode -ne 0) { throw "msiexec $action ended with $($p.ExitCode)" }
}

function Try-App([string]$exe) {
  $app = Start-Process $exe -PassThru
  $title = ''
  for ($i = 0; $i -lt 60 -and $title -ne 'netSwitch'; $i++) {
    Start-Sleep -Milliseconds 500
    if ($app.HasExited) { throw "the app ended with code $($app.ExitCode)" }
    $app.Refresh(); $title = $app.MainWindowTitle
  }
  if ($title -ne 'netSwitch') { throw 'no window within 30 s' }
  Start-Sleep -Seconds 5
  if ($app.HasExited) { throw 'the app ended by itself' }
  logman query 'netSwitch traffic' -ets | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'the trace session does not run' }
  "the window is open and the trace runs: $exe"

  $app.CloseMainWindow() | Out-Null
  if (-not $app.WaitForExit(15000)) { throw 'the app did not close' }
  logman query 'netSwitch traffic' -ets | Out-Null
  if ($LASTEXITCODE -eq 0) { throw 'the trace session was left behind' }
  'closed, with no trace session left behind'
}

$msi = (Get-ChildItem "$Folder/netSwitch-*-x64.msi").FullName
Install '/i' $msi
$entry = Get-ItemProperty 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' | Where-Object { $_.PSObject.Properties['DisplayName'] -and $_.DisplayName -eq 'netSwitch' }
if (-not $entry) { throw 'Windows does not list netSwitch as installed' }
$exe = Join-Path $env:ProgramFiles 'netSwitch\netswitch.exe'
"installed: $exe, version $($entry.DisplayVersion)"
if (-not (Test-Path (Join-Path $env:ProgramFiles 'netSwitch\LICENSE.txt'))) { throw 'LICENSE.txt is missing: the copy would take itself for a portable one' }
Try-App $exe
Install '/x' $msi
if (Test-Path $exe) { throw 'the uninstaller left the app' }
'uninstalled'

Try-App (Get-ChildItem "$Folder/netSwitch-*.exe").FullName
exit 0
