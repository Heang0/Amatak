$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$name='Amatak encrypted database backup'
$script=Join-Path $PSScriptRoot 'daily-backup.ps1'
$arguments='-NoProfile -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File "'+$script+'"'
$action=New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -Argument $arguments -WorkingDirectory $root
$trigger=New-ScheduledTaskTrigger -Daily -At '02:00'
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 30) -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew
$owner=New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
$prior=Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
if ($prior -and $prior.Actions.Arguments -ne $arguments) {throw 'Unrelated scheduled task already exists'}
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Principal $owner -Force | Out-Null
Get-ScheduledTaskInfo -TaskName $name | Format-List NextRunTime,LastTaskResult
