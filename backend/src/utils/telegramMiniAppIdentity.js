import crypto from 'node:crypto';
import { verifyTelegramInitData } from './telegramInitData.js';

const publicKey = crypto.createPublicKey({
  key: Buffer.from(
    '302a300506032b6570032100' +
    'e7bf03a2fa4602af4580703d88dda5bb59f32ed8b02a56c187fe7d34caed242d',
    'hex'
  ),
  format: 'der',
  type: 'spki'
});

export function verifyTelegramMiniAppIdentity(initData, botToken) {
  const user = verifyTelegramInitData(initData, botToken);

  if (!user) return null;

  const botId = String(botToken).split(':')[0];

  if (!/^\d{6,16}$/.test(botId)) return null;

  const params = new URLSearchParams(initData);
  const signature = params.get('signature');

  if (!signature || !/^[A-Za-z0-9_-]+={0,2}$/.test(signature)) {
    return null;
  }

  const authDate = Number(params.get('auth_date'));
  const now = Math.floor(Date.now() / 1000);

  if (
    !Number.isSafeInteger(authDate) ||
    authDate > now + 30 ||
    now - authDate > 300
  ) {
    return null;
  }

  params.delete('hash');
  params.delete('signature');
  params.sort();

  const message = botId + ':WebAppData\n' +
    [...params.entries()]
      .map(([key, value]) => `${key}=${value}`)
      .join('\n');

  try {
    const bytes = Buffer.from(signature, 'base64url');

    if (bytes.length !== 64) return null;

    const valid = crypto.verify(
      null,
      Buffer.from(message, 'utf8'),
      publicKey,
      bytes
    );

    return valid ? user : null;
  } catch {
    return null;
  }
}
