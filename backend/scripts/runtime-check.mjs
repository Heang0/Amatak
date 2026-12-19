import 'dotenv/config';
import dotenv from 'dotenv';
import postgres from 'postgres';
import {readFileSync,writeFileSync,existsSync,unlinkSync} from 'node:fs';
const local=readFileSync('.env','utf8');
const file='backups/runtime.env';
const url=existsSync(file)?dotenv.parse(readFileSync(file)).DATABASE_URL:process.env.DATABASE_URL;
const sql=postgres(url,{prepare:false,ssl:{ca:readFileSync('prod-ca-2021.crt'),rejectUnauthorized:true},connect_timeout:12,max:1});
try {
  const [r]=await sql`select current_user, (select count(*) from public.users where role='superadmin') admins,
    (select count(*) from private.amatak_sessions) sessions,has_table_privilege('private.payment_events','UPDATE') edit_audit`;
  if(r.current_user!=='amatak_runtime'||r.edit_audit||r.admins!=='1') throw Error('Runtime role check failed');
  console.log(r);
  let next=local.replace(/^DATABASE_URL=.*$/m,()=> 'DATABASE_URL='+url);
  if(!/^PERSIST_SESSIONS=/m.test(next)) next+='\nPERSIST_SESSIONS=true\n';
  if(next!==local) writeFileSync('.env',next);
  if(existsSync(file) && dotenv.parse(readFileSync('.env')).DATABASE_URL===url) unlinkSync(file);
} catch(e){console.error('Runtime verification failed',e.code||e.name);process.exitCode=1}
finally {await sql.end()}
