import { createHash, randomBytes, randomInt } from 'node:crypto';
import { sql } from '../db/index.ts';

const digest = value => createHash('sha256').update(value).digest('hex');
const clean = value => String(value || '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 120);

export async function purchaseChat(req, res, query = sql) {
  const admin = req.user._id;
  res.set('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    const [row] = await query`select right(chat_id, 4) as ending from private.purchase_chats where admin_id=${admin}`;
    return res.json({ ending: row?.ending || null });
  }
  if (req.method === 'DELETE') {
    await query`delete from private.purchase_chats where admin_id=${admin}`;
    return res.json({ ending: null });
  }
  if (req.body?.action === 'connect') {
    if (!process.env.TELEGRAM_BOT_TOKEN) return res.status(503).json({ message: 'Telegram bot is not configured.' });
    const key = randomBytes(24).toString('hex');
    const username = (process.env.TELEGRAM_BOT_USERNAME || process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || 'amatakshop_bot').replace(/^@/, '');
    await query`insert into private.purchase_chats(admin_id, challenge, valid_until)
      values (${admin}, ${digest(key)}, now()+interval '5 minutes')
      on conflict (admin_id) do update set challenge=excluded.challenge, valid_until=excluded.valid_until,
        pending_chat=null, confirmation=null, attempts=0`;
    return res.json({ url: 'https://t.me/' + username + '?start=alerts_' + key });
  }
  const code = req.body?.code;
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return res.status(400).json({ message: 'Enter the six-digit code.' });
  const [linked] = await query`update private.purchase_chats set chat_id=pending_chat, connected_at=now(),
      challenge=null, pending_chat=null, confirmation=null, valid_until=null
    where admin_id=${admin} and valid_until>now() and attempts<5 and confirmation=${digest(code)}
    returning right(chat_id,4) as ending`;
  if (!linked) {
    await query`update private.purchase_chats set attempts=attempts+1 where admin_id=${admin} and confirmation is not null`;
    return res.status(400).json({ message: 'Incorrect or expired code. Try again or reconnect.' });
  }
  return res.json(linked);
}

export async function pairPurchaseChat(key, msg, bot, query = sql) {
  if (msg.chat.type !== 'private' || msg.chat.id !== msg.from?.id || !bot) return;
  const code = String(randomInt(100000, 1000000));
  const [row] = await query`update private.purchase_chats set pending_chat=${String(msg.chat.id)},
      confirmation=${digest(code)}, challenge=null
    where challenge=${digest(key)} and valid_until>now() returning admin_id`;
  if (row) await bot.sendMessage(msg.chat.id, 'Amatak purchase alerts\nEnter ' + code +
    ' in Superadmin → Stores to confirm this private chat. Never share this code.');
}

export function purchaseMessage(row) {
  const username = clean(row.username).replace(/^@/, '');
  const contact = /^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(username) ? username : null;
  const ownerId = /^[1-9]\d{0,18}$/.test(row.telegram_id) ? row.telegram_id : null;
  const request = 'Hello! Your ' + clean(row.plan) + ' plan is active. Please send your public bank payment link for ' + clean(row.store) + '. Please do not send passwords, OTPs or API keys.';
  const buttons = [];
  if (ownerId) buttons.push([{ text: 'Contact store admin', url: 'tg://user?id=' + ownerId }]);
  if (contact) buttons.push([{ text: 'Message @' + contact, url: 'https://t.me/' + contact + (row.has_link || row.connected ? '' : '?text=' + encodeURIComponent(request)) }]);
  buttons.push([{ text: 'Configure payment', url: 'https://amatak-kh.site/superadmin/stores?paymentStore=' + encodeURIComponent(row.store_id) }]);
  const message = [
    '✅ Subscription paid',
    clean(row.store) + ' · ' + clean(row.plan) + ' · ' + (row.billing_cycle === 'annually' ? 'Annual' : 'Monthly'),
    Number(row.amount).toFixed(2) + ' ' + row.currency,
    'Admin: ' + clean(row.owner),
    row.phone && 'Phone: ' + clean(row.phone),
    row.email && 'Email: ' + clean(row.email),
    row.connected ? 'Payment setup already connected.' : row.has_link ? 'Payment link submitted. Open payment setup to review it.' : 'Ask the admin for their public bank payment link.',
    'Reference: ' + row.payment_id,
  ].filter(Boolean).join('\n');
  return [message, { disable_web_page_preview: true, reply_markup: { inline_keyboard: buttons } }];
}

export async function deliverPurchaseAlerts(paymentId = null, query = sql, sender) {
  if (!sender) {
    if (!process.env.TELEGRAM_BOT_TOKEN) return;
    const bot = (await import('./telegramBot.js')).default;
    if (!bot) return;
    sender = bot.sendMessage.bind(bot);
  }
  // Claim each delivery before contacting Telegram. Crashed or failed sends become eligible again.
  const rows = await query`with claimed as (
    insert into private.purchase_alerts(admin_id,payment_id,retry_at)
    select c.admin_id,p.id,now()+interval '2 minutes'
    from private.purchase_chats c join public.users a on a.id=c.admin_id and a.role='superadmin'
    join public.subscription_payments p on p.status='PAID' and p.paid_at>=c.connected_at
    left join private.purchase_alerts d on d.payment_id=p.id and d.admin_id=c.admin_id
    where c.chat_id is not null and (${paymentId}::text is null or p.id=${paymentId})
      and d.sent_at is null and (d.retry_at is null or d.retry_at<=now())
    order by p.paid_at limit 10
    on conflict(admin_id,payment_id) do update set retry_at=excluded.retry_at
      where purchase_alerts.sent_at is null and purchase_alerts.retry_at<=now()
    returning admin_id,payment_id
  )
  select q.*, c.chat_id, p.store_id,p.amount,p.currency,p.billing_cycle,pl.name as plan,
    s.name as store,u.name as owner,u.email,u.telegram_id,
    coalesce(nullif(u.phone,''),s.contact->>'phone') as phone,s.contact->>'telegramUsername' as username,
    coalesce(s.payment_settings->>'cutluyApiKey','')<>'' as connected,
    coalesce(s.payment_settings->>'cutluyPaymentLink','')<>'' as has_link
  from claimed q join private.purchase_chats c on c.admin_id=q.admin_id
    join public.subscription_payments p on p.id=q.payment_id
    join public.subscription_plans pl on pl.id=p.plan_id
    join public.stores s on s.id=p.store_id join public.users u on s.owner_id=u.id`;
  await Promise.all(rows.map(async row => {
    try {
      await sender(row.chat_id, ...purchaseMessage(row));
      await query`update private.purchase_alerts set sent_at=now() where admin_id=${row.admin_id} and payment_id=${row.payment_id}`;
    } catch {
      console.warn('Purchase alert delivery failed; queued for retry.');
    }
  }));
}

export function schedulePurchaseAlerts(id) {
  if (process.env.TELEGRAM_POLLING === 'false' && !process.env.TELEGRAM_WEBHOOK_URL) return;
  deliverPurchaseAlerts(id).catch(() => console.warn('Purchase alerts unavailable. Check database migration 0004.'));
}
