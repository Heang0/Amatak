import 'dotenv/config';
import {readFileSync} from 'node:fs';
import postgres from 'postgres';
const url=new URL(process.env.DIRECT_URL);
if(!url.username.endsWith('.tgdhzgdfvxdpuoteyrcq')) throw Error('Unexpected target');
const sql=postgres(url.toString(),{ssl:{rejectUnauthorized:true,ca:readFileSync('prod-ca-2021.crt')},prepare:false,connect_timeout:12});
try {
console.log(await sql`select current_user, current_setting('server_version'), (select count(*) from public.users where role='superadmin') as admins, (select count(*) from public.stores) as stores`);
console.log(await sql`select created_at,left(hash,12) from drizzle.__drizzle_migrations order by created_at`);
console.log(await sql`select schemaname,tablename,rowsecurity,tableowner,has_table_privilege('anon',format('%I.%I',schemaname,tablename),'SELECT') as anon from pg_tables where schemaname in ('public','private','drizzle')`.then(x=>x.map(r=>Object.values(r).join(' '))));
console.log(await sql`select rolname,rolbypassrls from pg_roles where rolname in ('anon','authenticated','amatak_runtime','postgres')`);
console.log(await sql`select count(*) as policies from pg_policies where schemaname='public'`);
} finally {await sql.end()}
if (process.env.VERCEL_API_TOKEN && process.env.VERCEL_PROJECT_ID) {
 const res=await fetch('https://api.vercel.com/v9/projects/'+encodeURIComponent(process.env.VERCEL_PROJECT_ID),{headers:{Authorization:'Bearer '+process.env.VERCEL_API_TOKEN}});
 const p=await res.json();console.log('Vercel',res.status,p.name,p.framework,p.rootDirectory,p.targets?.production?.alias,p.env?.map(e=>e.key));
}
