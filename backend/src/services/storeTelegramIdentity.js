import { randomBytes } from 'node:crypto';
import { sql } from '../db/index.ts';

export async function findStoreTelegramIdentity(
  storeId,
  telegramId
) {
  const [identity] = await sql`
    SELECT user_id, bot_id, store_id
    FROM private.store_telegram_identities
    WHERE store_id = ${storeId}
      AND telegram_id = ${telegramId}
  `;

  return identity || null;
}

export async function createStoreTelegramIdentity({
  storeId,
  telegramId,
  botId,
  name
}) {
  return sql.begin(async tx => {
    const lockKey = `telegram:${storeId}:${telegramId}`;

    await tx`
      SELECT pg_advisory_xact_lock(
        hashtextextended(${lockKey}, 0)
      )
    `;

    const [existing] = await tx`
      SELECT user_id, bot_id, store_id
      FROM private.store_telegram_identities
      WHERE store_id = ${storeId}
        AND telegram_id = ${telegramId}
    `;

    if (existing) return existing;

    const userId = randomBytes(12).toString('hex');

    await tx`
      INSERT INTO public.users (id, name, role)
      VALUES (${userId}, ${name}, 'customer')
    `;

    const [identity] = await tx`
      INSERT INTO private.store_telegram_identities (
        store_id,
        telegram_id,
        bot_id,
        user_id
      )
      VALUES (
        ${storeId},
        ${telegramId},
        ${botId},
        ${userId}
      )
      RETURNING user_id, bot_id, store_id
    `;

    return identity;
  });
}

export async function getStoreTelegramScope(userId) {
  const [identity] = await sql`
    SELECT store_id, bot_id
    FROM private.store_telegram_identities
    WHERE user_id = ${userId}
  `;

  return identity || null;
}

export async function getStoreTelegramContact(storeId, userId) {
  if (
    !/^[a-f0-9]{24}$/i.test(String(storeId || '')) ||
    !/^[a-f0-9]{24}$/i.test(String(userId || ''))
  ) {
    return null;
  }

  const [identity] = await sql`
    SELECT telegram_id
    FROM private.store_telegram_identities
    WHERE store_id = ${storeId}
      AND user_id = ${userId}
  `;

  const telegramId = String(identity?.telegram_id || '');

  if (!/^[1-9]\d{0,18}$/.test(telegramId)) {
    return null;
  }

  return { telegramId };
}

export const storeTelegramIdentity = {
  getScope: getStoreTelegramScope,
  getContact: getStoreTelegramContact
};
