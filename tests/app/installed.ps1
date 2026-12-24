# The installer that ships, on a fresh Windows (CI): it installs silently, the installed app opens its
# window and measures, closing it ends the trace session, and the uninstaller takes it away again.
$ErrorActionPreference = 'Stop'
$setup = Get-ChildItem target/release/bundle/nsis/*-setup.exe | Select-Object -First 1
Start-Process $setup.FullName -ArgumentList '/S' -Wait
$keys = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*'
$entry = Get-ItemProperty $keys -ErrorAction SilentlyContinue | Where-Object { $_.PSObject.Properties['DisplayName'] -and $_.DisplayName -eq 'netSwitch' } | Select-Object -First 1
if (-not $entry) { throw 'Windows does not list netSwitch as installed' }
$dir = $entry.InstallLocation.Trim('"')
$exe = Join-Path $dir 'netswitch.exe'
"installed: $exe, version $($entry.DisplayVersion)"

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
'the window is open and the trace runs'

$app.CloseMainWindow() | Out-Null
if (-not $app.WaitForExit(15000)) { throw 'the app did not close' }
logman query 'netSwitch traffic' -ets | Out-Null
if ($LASTEXITCODE -eq 0) { throw 'the trace session was left behind' }
'closed, with no trace session left behind'

Start-Process (Join-Path $dir 'uninstall.exe') -ArgumentList '/S' -Wait
for ($i = 0; $i -lt 40 -and (Test-Path $exe); $i++) { Start-Sleep -Milliseconds 500 }
if (Test-Path $exe) { throw 'the uninstaller left the app' }
'uninstalled'
exit 0
