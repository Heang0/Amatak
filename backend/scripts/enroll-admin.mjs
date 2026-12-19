import 'dotenv/config';
import {readFileSync,writeFileSync} from 'node:fs';
import {createInterface} from 'node:readline/promises';
import {TOTP,Secret} from 'otpauth';
import postgres from 'postgres';

if (!process.stdin.isTTY || !process.stdout.isTTY) throw Error('Use a private interactive terminal');
const db=postgres(process.env.DATABASE_URL,{ssl:{ca:readFileSync('prod-ca-2021.crt'),rejectUnauthorized:true},prepare:false,max:1});
const prompt=createInterface({input:process.stdin,output:process.stdout});
try {
  const admins=await db`select id from public.users where role='superadmin'`;
  if(admins.length!==1) throw Error('Expected a single administrator');
  const id=admins[0].id;
  const secrets=JSON.parse(process.env.MFA_SECRETS || '{}');
  if(secrets[id]) throw Error('Administrator already enrolled');
  const otp=new TOTP({secret:new Secret({size:20})});
  console.log('Amatak superadmin MFA enrollment\nOpen Google Authenticator or another TOTP app. Choose Enter setup key.\nAccount: Amatak Admin. Type: Time based.\nKeep this setup key private. Save it in your password manager for recovery.\n');
  console.log(otp.secret.base32);
  for(let i=0;i<5;i++){
    const token=(await prompt.question('Enter the six digits from the app (Enter alone cancels): ')).trim();
    if(!token)break;
    if(otp.validate({token,window:1})===null){console.log('Try a new code.');continue}
    const original=readFileSync('.env','utf8');
    secrets[id]=otp.secret.base32;
    const line="MFA_SECRETS='"+JSON.stringify(secrets)+"'";
    const updated=/^MFA_SECRETS=/m.test(original)?original.replace(/^MFA_SECRETS=.*$/m,line):original+'\n'+line+'\n';
    await db`update private.amatak_sessions set revoked_at=now() where user_id=${id} and revoked_at is null`;
    writeFileSync('.env',updated);
    await import('./prepare-render.mjs');
    console.clear();
    console.log('Enrollment verified. Restart the API to load the new setting.');
    break;
  }
} finally {prompt.close();await db.end()}
