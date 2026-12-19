import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {parse} from 'dotenv';

const target='.env.production.local';
const local=parse(readFileSync('.env'));
const previous=existsSync(target)?parse(readFileSync(target)):{};
if (!new URL(local.DATABASE_URL).username.startsWith('amatak_runtime.')) throw Error('Use the runtime account');
const settings={
  NODE_ENV:'production',
  NODE_VERSION:'22.24.0',
  ALLOWED_ORIGINS:[...new Set([...(previous.ALLOWED_ORIGINS || 'https://amatak-kh.vercel.app').split(','), 'https://amatak-kh.site', 'https://www.amatak-kh.site'])].join(','),
  TRUST_PROXY_HOPS:previous.TRUST_PROXY_HOPS || '1',
  DATABASE_URL:local.DATABASE_URL,
  JWT_SECRET:previous.JWT_SECRET || randomBytes(48).toString('base64url'),
  MERCHANT_KEY_BASE64:local.MERCHANT_KEY_BASE64,
  MFA_SECRETS:local.MFA_SECRETS || '{}',
  PERSIST_SESSIONS:'true'
};
for(const k of ['CLOUDINARY_CLOUD_NAME','CLOUDINARY_API_KEY','CLOUDINARY_API_SECRET','NEXT_PUBLIC_GOOGLE_CLIENT_ID','TELEGRAM_BOT_TOKEN','CUTLUY_API_KEY','CUTLUY_WEBHOOK_SECRET','KHPAY_API_KEY','KHPAY_API_URL','SECURITY_ALERT_CHAT_ID']){
  if(local[k])settings[k]=local[k];
}
const contents=Object.entries(settings).map(([k,v])=>{
  if(typeof v!=='string' || /[\r\n']/.test(v))throw Error('Review '+k);
  return k+"='"+v+"'";
}).join('\n')+'\n';
writeFileSync(target,contents,{mode:0o600});
console.log('Local Render draft prepared. Enrolled admins:',Object.keys(JSON.parse(settings.MFA_SECRETS)).length);
