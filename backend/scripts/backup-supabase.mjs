// The only supported local export now encrypts the stream before writing it.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const result=spawnSync('powershell.exe',['-NoProfile','-ExecutionPolicy','RemoteSigned','-File',fileURLToPath(new URL('./daily-backup.ps1',import.meta.url))],{stdio:'inherit'});
process.exitCode=result.status ?? 1;
