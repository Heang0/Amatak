param([switch]$RestoreTest)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
Add-Type -AssemblyName System.Security
$folder = Join-Path $env:LOCALAPPDATA 'AmatakSecurity'
New-Item -ItemType Directory -Path $folder -Force | Out-Null
$keyFile = Join-Path $folder 'backup.dpapi'
$scope = [System.Security.Cryptography.DataProtectionScope]::CurrentUser
$log = Join-Path $folder 'backup.log'
try {
  if (!(Test-Path -LiteralPath $keyFile)) {
    if (Get-ChildItem backups -Filter 'daily-*.enc') { throw 'Existing encrypted backups require the original key' }
    $bytes = New-Object byte[] 32
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    [IO.File]::WriteAllBytes($keyFile,[Security.Cryptography.ProtectedData]::Protect($bytes,$null,$scope))
  }
  $ErrorActionPreference='Continue'
  docker version --format '{{.Server.Version}}' 2>$null | Out-Null
  $ErrorActionPreference='Stop'
  if ($LASTEXITCODE) { docker desktop start --timeout 180 }
  $env:AMATAK_BACKUP_KEY = [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($keyFile),$null,$scope))
  $cliArgs = @('scripts/daily-backup.mjs')
  if ($RestoreTest) { $cliArgs += '--restore-test' }
  & '.\node_modules\.bin\node.cmd' @cliArgs
  if ($LASTEXITCODE) {throw 'Backup or access check failed'}
  Add-Content -LiteralPath $log -Value "$(Get-Date -Format o) Backup and permissions verified"
} catch {
  Add-Content -LiteralPath $log -Value "$(Get-Date -Format o) Backup or permission check failed"
  $env:AMATAK_EVENT='Database backup or permissions check failed. See the AmatakSecurity backup log.'
  & (Join-Path $PSScriptRoot 'notify.ps1')
  throw
} finally { Remove-Item Env:AMATAK_BACKUP_KEY -ErrorAction SilentlyContinue }
