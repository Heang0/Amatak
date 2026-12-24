import { sql } from '../db/index.ts';
import Store from '../models/Store.js';

export async function getTelegramVisitors(req, res) {
  res.set('Cache-Control', 'no-store');

  try {
    const store = await Store.findById(req.params.id);

    if (
      !store ||
      String(store.ownerId) !== String(req.user?._id)
    ) {
      return res.status(403).json({
        message: 'Not authorized'
      });
    }

    if (process.env.TELEGRAM_VISITOR_TRACKING !== 'true') {
      return res.json({ enabled: false });
    }

    const storeId = String(store._id);

    const [stats] = await sql`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (
          WHERE first_seen_at >= now() - interval '24 hours'
        )::int AS new_today,
        COUNT(*) FILTER (
          WHERE first_seen_at >= now() - interval '7 days'
        )::int AS new_this_week,
        COUNT(*) FILTER (
          WHERE last_seen_at >= now() - interval '7 days'
        )::int AS active_this_week
      FROM private.store_telegram_visitors
      WHERE store_id = ${storeId}
    `;

    const visitors = await sql`
      SELECT
        id,
        first_name,
        last_name,
        username,
        photo_url,
        first_source,
        first_seen_at,
        last_seen_at
      FROM private.store_telegram_visitors
      WHERE store_id = ${storeId}
      ORDER BY last_seen_at DESC
      LIMIT 100
    `;

    return res.json({
      enabled: true,
      stats,
      visitors
    });

  } catch {
    console.error('Telegram visitor statistics failed');

    return res.status(500).json({
      message: 'Could not load Telegram visitors'
    });
  }
}
