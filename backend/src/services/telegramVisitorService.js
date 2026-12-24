import { randomUUID } from 'node:crypto';
import { sql } from '../db/index.ts';

export async function trackTelegramVisitor(store, user, source) {
  if (!store?._id || store.isActive === false) return null;
  if (!user?.id || user.is_bot) return null;
  if (!['bot_start', 'mini_app'].includes(source)) return null;

  const storeId = String(store._id);
  const telegramId = String(user.id);

  if (!/^[1-9]\d{0,18}$/.test(telegramId)) return null;

  const firstName = String(user.first_name || '').slice(0, 128);
  const lastName = String(user.last_name || '').slice(0, 128);
  const username = /^[A-Za-z0-9_]{1,32}$/.test(user.username || '')
    ? user.username
    : null;

  let photoUrl = null;

  if (typeof user.photo_url === 'string' && user.photo_url.length <= 2048) {
    try {
      const url = new URL(user.photo_url);

      if (
        url.protocol === 'https:' &&
        !url.username &&
        !url.password &&
        (url.hostname === 't.me' ||
         url.hostname.endsWith('.telegram.org'))
      ) {
        photoUrl = url.href;
      }
    } catch {}
  }

  const inserted = await sql`
    INSERT INTO private.store_telegram_visitors (
      id,
      store_id,
      telegram_id,
      first_name,
      last_name,
      username,
      photo_url,
      first_source
    )
    VALUES (
      ${randomUUID()},
      ${storeId},
      ${telegramId},
      ${firstName},
      ${lastName},
      ${username},
      ${photoUrl},
      ${source}
    )
    ON CONFLICT (store_id, telegram_id)
    DO NOTHING
    RETURNING id
  `;

  const isNew = inserted.length > 0;

  if (!isNew) {
    await sql`
      UPDATE private.store_telegram_visitors
      SET first_name = ${firstName},
          last_name = ${lastName},
          username = ${username},
          photo_url = CASE WHEN ${source} = 'mini_app' THEN ${photoUrl}::text ELSE photo_url END,
          last_seen_at = now()
      WHERE store_id = ${storeId}
        AND telegram_id = ${telegramId}
    `;
  }

  if (isNew && store.telegramGroupId) {
    const message = [
      '👤 អ្នកចូលមើលហាងថ្មី | New Telegram Visitor',
      '',
      '🏪 Store: ' + store.name,
      '👤 Name: ' + ([firstName, lastName].filter(Boolean).join(' ') || 'Visitor'),
      '💬 Telegram: ' + (username ? '@' + username : 'No public username'),
      '📱 Source: ' + (source === 'bot_start' ? 'Telegram Bot' : 'Telegram Mini App'),
      '',
      '🆕 First visit'
    ].join('\n');

    try {
      const { sendTelegramNotification } = await import('./telegramBot.js');

      await sendTelegramNotification(
        store.telegramGroupId,
        message,
        {}
      );
    } catch {
      console.error('Telegram visitor notification failed');
    }
  }

  return { isNew };
}
