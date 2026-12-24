import crypto from 'node:crypto';
import { sql } from '../db/index.ts';

export async function consumeTelegramSignature(
  initData,
  botId,
  query = sql
) {
  const params = new URLSearchParams(initData);
  const signature = params.get('signature');
  const authDate = Number(params.get('auth_date'));
  const now = Math.floor(Date.now() / 1000);

  if (
    !signature ||
    !Number.isSafeInteger(authDate) ||
    authDate > now + 30 ||
    now - authDate > 300
  ) {
    return false;
  }

  const bytes = Buffer.from(signature, 'base64url');

  if (bytes.length !== 64) return false;

  const hash = crypto
    .createHash('sha256')
    .update(String(botId) + ':')
    .update(bytes)
    .digest('hex');

  const expires = new Date(
    (authDate + 360) * 1000
  ).toISOString();

  await query`
    DELETE FROM private.telegram_mini_app_replays
    WHERE expires_at < now()
  `;

  const inserted = await query`
    INSERT INTO private.telegram_mini_app_replays
      (signature_hash, expires_at)
    VALUES
      (${hash}, ${expires}::timestamptz)
    ON CONFLICT (signature_hash)
    DO NOTHING
    RETURNING signature_hash
  `;

  return inserted.length === 1;
}
