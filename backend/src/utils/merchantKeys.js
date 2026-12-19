import { createCipheriv,createDecipheriv,randomBytes } from 'node:crypto';

function key() {
  const bytes = Buffer.from(process.env.MERCHANT_KEY_BASE64 || '', 'base64');
  if (bytes.length !== 32) throw Error('Configure MERCHANT_KEY_BASE64 with 32 random bytes');
  return bytes;
}

export function sealKey(value,storeId) {
  if (!value || value.startsWith('v1:')) return value;
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm',key(),iv);
  cipher.setAAD(Buffer.from(storeId));
  const data = Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
  return 'v1:'+Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64');
}

export function openKey(value,storeId) {
  if (!value?.startsWith('v1:')) return value;
  const data = Buffer.from(value.slice(3),'base64');
  const cipher = createDecipheriv('aes-256-gcm',key(),data.subarray(0,12));
  cipher.setAAD(Buffer.from(storeId));
  cipher.setAuthTag(data.subarray(12,28));
  return Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]).toString('utf8');
}
