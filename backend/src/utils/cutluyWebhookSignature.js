import crypto from 'node:crypto';

const SIGNATURE_TOLERANCE_SECONDS = 300;

export const isValidCutLuyWebhookSignature = (signatureHeader, rawBody, secret, now = Date.now()) => {
  if (typeof signatureHeader !== 'string' || !Buffer.isBuffer(rawBody) || !secret) {
    return false;
  }

  const parts = signatureHeader.split(',').map((part) => {
    const separator = part.indexOf('=');
    if (separator < 0) return null;
    return [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
  }).filter(Boolean);

  const timestamp = parts.find(([key]) => key === 't')?.[1];
  const signatures = parts.filter(([key]) => key === 'v1').map(([, value]) => value);
  if (!timestamp || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > SIGNATURE_TOLERANCE_SECONDS) return false;

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody.toString('utf8')}`)
    .digest();

  return signatures.some((signature) => {
    if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
    return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), expectedSignature);
  });
};
