$ErrorActionPreference='Stop'
$folder = Join-Path $env:LOCALAPPDATA 'AmatakSecurity'
New-Item -ItemType Directory -Path $folder -Force | Out-Null
Add-Content -LiteralPath (Join-Path $folder 'alerts.log') -Value "$(Get-Date -Format o) $env:AMATAK_EVENT"
if ([Environment]::UserInteractive) {
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -AssemblyName System.Drawing
  $icon=New-Object System.Windows.Forms.NotifyIcon
  try {
    $icon.Icon=[Drawing.SystemIcons]::Warning
    $icon.Visible=$true
    $icon.ShowBalloonTip(6000,'Amatak security',$env:AMATAK_EVENT,[Windows.Forms.ToolTipIcon]::Warning)
    Start-Sleep -Seconds 7
  } finally { $icon.Dispose() }
}
