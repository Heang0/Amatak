import 'dotenv/config';
import postgres from 'postgres';
import {drizzle} from 'drizzle-orm/postgres-js';
import {migrate} from 'drizzle-orm/postgres-js/migrator';
import {randomBytes,createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
const target=new URL(process.env.DIRECT_URL);
const app=new URL(process.env.DATABASE_URL);
if (![target,app].every(u=>u.hostname==='aws-0-ap-southeast-1.pooler.supabase.com' && u.username.endsWith('.tgdhzgdfvxdpuoteyrcq'))) throw Error('Unexpected target');
const options={ssl:{ca:readFileSync('prod-ca-2021.crt'),rejectUnauthorized:true},prepare:false,max:1,connect_timeout:12};
const sql=postgres(target.toString(),options);
try {
  const journal=JSON.parse(readFileSync('drizzle/meta/_journal.json')).entries;
  const applied=await sql`select created_at,hash from drizzle.__drizzle_migrations order by created_at`;
  if(applied.length<3 || journal.length!==4 || applied.some((x,i)=>Number(x.created_at)!==journal[i].when ||
    x.hash!==createHash('sha256').update(readFileSync('drizzle/'+journal[i].tag+'.sql')).digest('hex'))) throw Error('Journal mismatch');
  if(applied.length===3) {
    await sql`set lock_timeout='5s'`;
    await migrate(drizzle(sql),{migrationsFolder:'drizzle'});
  }
  const [result]=await sql`select count(*) from pg_tables where schemaname in ('public','private') and
    (not rowsecurity or has_table_privilege('anon',format('%I.%I',schemaname,tablename),'SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('authenticated',format('%I.%I',schemaname,tablename),'SELECT,INSERT,UPDATE,DELETE'))`;
  console.log('Unrestricted tables',result.count);
  if (+result.count) throw Error('Access check failed');
  const [role]=await sql`select rolcanlogin from pg_roles where rolname='amatak_runtime'`;
  if(!role.rolcanlogin) {
    const secret=randomBytes(36).toString('hex');
    app.username='amatak_runtime.tgdhzgdfvxdpuoteyrcq';
    app.password=secret;
    writeFileSync('backups/runtime.env','DATABASE_URL='+app.toString()+'\n',{flag:'wx',mode:0o600});
    await sql.unsafe("ALTER ROLE amatak_runtime LOGIN PASSWORD '"+secret+"'");
  }
} catch(e) { console.error('Access setup stopped',e.code,e.message?.split('\n')[0].slice(0,120)); process.exitCode=1; }
finally {await sql.end()}
