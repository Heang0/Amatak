import 'dotenv/config';
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {createReadStream,createWriteStream,readFileSync,mkdirSync,renameSync,statSync,openSync,readSync,closeSync,appendFileSync} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {once} from 'node:events';
import postgres from 'postgres';
const key=Buffer.from(process.env.AMATAK_BACKUP_KEY || '','base64');
delete process.env.AMATAK_BACKUP_KEY;
if(key.length!==32) throw Error('Use daily-backup.ps1');
mkdirSync('backups',{recursive:true});
const url=new URL(process.env.DIRECT_URL);
if(url.hostname!=='aws-0-ap-southeast-1.pooler.supabase.com'||!url.username.endsWith('.tgdhzgdfvxdpuoteyrcq')) throw Error('Unexpected database');
const image='postgres:18-alpine';
const vars={PGHOST:url.hostname,PGUSER:decodeURIComponent(url.username),PGPASSWORD:decodeURIComponent(url.password),PGPORT:url.port,
 PGDATABASE:url.pathname.slice(1),PGSSLROOTCERT:'/ca.crt',PGSSLMODE:'verify-full',PGCONNECT_TIMEOUT:'20'};
async function run(args,streams,env={}) {
  const child=spawn('docker',['run','--rm',...args],{env:{...process.env,...env},stdio:['pipe','pipe','inherit'],windowsHide:true});
  const [exit]=await Promise.all([once(child,'close'),streams(child)]);
  if(exit[0]!==0)throw Error('PostgreSQL backup tool failed');
}
async function verify(file, restore=false) {
  const size=statSync(file).size;
  const fd=openSync(file,'r'),iv=Buffer.alloc(12),tag=Buffer.alloc(16);
  try {readSync(fd,iv,0,12,0);readSync(fd,tag,0,16,size-16)}finally{closeSync(fd)}
  const dec=createDecipheriv('aes-256-gcm',key,iv);
  dec.setAuthTag(tag);
  const restoreCmd = [
    'initdb -D /tmp/pg -A trust >/dev/null',
    'pg_ctl -D /tmp/pg -l /tmp/log -w start >/dev/null',
    'echo "ALTER SCHEMA public RENAME TO empty_public; CREATE ROLE amatak_runtime;" | psql -v ON_ERROR_STOP=1 -d postgres >/dev/null',
    'pg_restore --exit-on-error --no-owner --no-acl -d postgres',
    'echo "SELECT 1 FROM private.amatak_sessions,private.payment_events,public.users LIMIT 0;" | psql -v ON_ERROR_STOP=1 -d postgres >/dev/null',
    'pg_ctl -D /tmp/pg -w stop >/dev/null'
  ].join('; ');
  const args = restore ? ['--user','postgres','--tmpfs','/tmp:rw,mode=1777',image,'sh','-ec',restoreCmd] :
    [image,'pg_restore','--no-owner','--no-acl','-f','/dev/null'];
  await run(['--network=none','-i',...args],
    child=>pipeline(createReadStream(file,{start:12,end:size-17}),dec,child.stdin));
}
const file=resolve('backups','daily-'+Date.now()+'.dump.enc');
const tmp=file+'.partial';
const iv=randomBytes(12);
const enc=createCipheriv('aes-256-gcm',key,iv);
const out=createWriteStream(tmp,{flags:'wx',mode:0o600});
out.write(iv);
await run(['-v',resolve('prod-ca-2021.crt')+':/ca.crt:ro',...Object.keys(vars).flatMap(k=>['-e',k]),image,
 'pg_dump','-Fc','--no-owner','--no-acl','--lock-wait-timeout=10s','-n','public','-n','private','-n','drizzle'],
 child=>pipeline(child.stdout,enc,out),vars);
appendFileSync(tmp,enc.getAuthTag());
await verify(tmp);
if (process.argv.includes('--restore-test')) await verify(tmp,true);
renameSync(tmp,file);
console.log('Verified encrypted archive',file);
const db=postgres(url.toString(),{ssl:{ca:readFileSync('prod-ca-2021.crt'),rejectUnauthorized:true},max:1,prepare:false});
try {
  const [check]=await db`select count(*) as total, count(*) filter(where not rowsecurity or
    has_table_privilege('anon',format('%I.%I',schemaname,tablename),'SELECT,INSERT,UPDATE,DELETE') or
    has_table_privilege('authenticated',format('%I.%I',schemaname,tablename),'SELECT,INSERT,UPDATE,DELETE')) as exposed
    from pg_tables where schemaname in ('public','private')`;
  if(+check.total<14||+check.exposed) throw Error('Database access policy drift');
  console.log('Database policy check passed',check.total);
}finally{await db.end()}
