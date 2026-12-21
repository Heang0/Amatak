param([switch]$Restore)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$folder = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../backups')).Path
$filter = if ($Restore) {'*.dump.dpapi'} else {'*.dump'}
$files = @(Get-ChildItem -LiteralPath $folder -File -Filter $filter)
if ($files.Count -ne 1) { throw 'Expected exactly one matching archive.' }
$source = $files[0]
if ($source.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Refusing a linked file.' }
$scope = [Security.Cryptography.DataProtectionScope]::CurrentUser
$path = $source.FullName
$bytes = [IO.File]::ReadAllBytes($path)
if ($Restore) {
  $target = [IO.Path]::ChangeExtension($path, $null)
  $output = [Security.Cryptography.ProtectedData]::Unprotect($bytes,$null,$scope)
} else {
  if ([Text.Encoding]::ASCII.GetString($bytes,0,5) -ne 'PGDMP') { throw 'Unexpected input format' }
  $target = $path + '.dpapi'
  $output = [Security.Cryptography.ProtectedData]::Protect($bytes,$null,$scope)
}
$stream = [IO.File]::Open($target,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write)
try { $stream.Write($output,0,$output.Length); $stream.Flush($true) } finally { $stream.Dispose() }
if (!$Restore) {
  $plain = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($target),$null,$scope)
  $current = [IO.File]::ReadAllBytes($path)
  if ($plain.Length -ne $bytes.Length -or $plain.Length -ne $current.Length) { throw 'Archive size changed' }
  for ($i=0; $i -lt $plain.Length; $i++) {
    if ($plain[$i] -ne $bytes[$i] -or $plain[$i] -ne $current[$i]) { throw 'Verification failed. Original retained.' }
  }
  Remove-Item -LiteralPath $path
  Write-Output 'Archive encrypted and byte verified for this Windows account.'
}
