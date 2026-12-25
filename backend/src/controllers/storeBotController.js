import { trackTelegramVisitor } from '../services/telegramVisitorService.js';
import crypto from 'node:crypto';
import Store from '../models/Store.js';
import { openKey, sealKey } from '../utils/merchantKeys.js';

const TOKEN_PATTERN = /^\d{6,15}:[A-Za-z0-9_-]{30,}$/;

const escapeHtml = (value = '') =>
  String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const getLaunchUrl = (store) => {
  const baseUrl = 'https://amatak-kh.site';
  return `${baseUrl}/${encodeURIComponent(store.slug)}`;
};

const getWebhookUrl = (req, storeId) => {
  const configured = (process.env.BACKEND_PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '');
  if (configured) {
    return `${configured}/api/stores/${encodeURIComponent(storeId)}/telegram-bot/webhook`;
  }
  const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
  const host = req.get('x-forwarded-host') || req.get('host');
  return `${proto}://${host}/api/stores/${encodeURIComponent(storeId)}/telegram-bot/webhook`;
};

const telegramApi = async (botToken, method, body) => {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    const err = new Error(data.description || `Telegram API ${method} failed`);
    err.statusCode = 400;
    throw err;
  }
  return data.result;
};

const isOwner = (store, user) =>
  Boolean(store && user && (String(store.ownerId) === String(user._id) || user.role === 'superadmin'));

// @desc    Get separate Telegram bot connection status for a store
// @route   GET /api/stores/:id/telegram-bot
// @access  Private (Store owner)
export const getStoreBotStatus = async (req, res) => {
  try {
    const store = await Store.findById(req.params.id);
    if (!store) return res.status(404).json({ message: 'Store not found' });
    if (!isOwner(store, req.user)) return res.status(403).json({ message: 'Not authorized' });

    const bot = store.paymentSettings?.telegramBot;
    const connected = Boolean(bot?.token && bot?.username);
    res.json({
      connected,
      username: connected ? bot.username : null,
      botUrl: connected ? `https://t.me/${bot.username}` : null,
      miniAppUrl: getLaunchUrl(store),
    });
  } catch {
    res.status(500).json({ message: 'Could not load bot status' });
  }
};

// @desc    Connect a separate Telegram bot token for a store & configure webhook + menu button
// @route   PUT /api/stores/:id/telegram-bot
// @access  Private (Store owner)
export const connectStoreBot = async (req, res) => {
  try {
    const store = await Store.findById(req.params.id);
    if (!store) return res.status(404).json({ message: 'Store not found' });
    if (!isOwner(store, req.user)) return res.status(403).json({ message: 'Not authorized' });

    const rawToken = typeof req.body?.botToken === 'string' ? req.body.botToken.trim() : '';
    if (!TOKEN_PATTERN.test(rawToken)) {
      return res.status(400).json({ message: 'Invalid Telegram Bot Token format. Copy it directly from @BotFather.' });
    }

    const webhookUrl = getWebhookUrl(req, store._id);
    if (!webhookUrl.startsWith('https://')) {
      return res.status(400).json({
        message: 'Connecting a separate Telegram bot requires an HTTPS backend URL (deploy to Render first).',
      });
    }

    const me = await telegramApi(rawToken, 'getMe');
    const webhookSecret = crypto.randomBytes(24).toString('hex');
    const launchUrl = getLaunchUrl(store);

    await telegramApi(rawToken, 'setWebhook', {
      url: webhookUrl,
      secret_token: webhookSecret,
      allowed_updates: ['message'],
    });

    await telegramApi(rawToken, 'setChatMenuButton', {
      menu_button: {
        type: 'web_app',
        text: 'Open Store',
        web_app: { url: launchUrl },
      },
    }).catch(() => {
      // Menu button is a convenience; webhook still works if Telegram rejects non-eligible button text
    });

    const storeIdStr = String(store._id);
    store.paymentSettings = {
      ...(store.paymentSettings || {}),
      telegramBot: {
        token: sealKey(rawToken, storeIdStr),
        webhookSecret: sealKey(webhookSecret, storeIdStr),
        username: me.username,
        connectedAt: new Date().toISOString(),
      },
    };
    await store.save();

    res.json({
      connected: true,
      username: me.username,
      botUrl: `https://t.me/${me.username}`,
      miniAppUrl: launchUrl,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({ message: err.message || 'Failed to connect Telegram bot' });
  }
};

// @desc    Disconnect separate Telegram bot for a store
// @route   DELETE /api/stores/:id/telegram-bot
// @access  Private (Store owner)
export const syncStoreBotMenu = async (req, res) => {
  res.set('Cache-Control', 'no-store');

  try {
    const store = await Store.findById(req.params.id);

    if (!store) {
      return res.status(404).json({ message: 'Store not found' });
    }

    if (!isOwner(store, req.user)) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const bot = store.paymentSettings?.telegramBot;

    if (!bot?.token || !bot?.username) {
      return res.status(400).json({ message: 'Telegram bot is not connected' });
    }

    const botToken = openKey(bot.token, String(store._id));
    const launchUrl = getLaunchUrl(store);

    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/setChatMenuButton`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          menu_button: {
            type: 'web_app',
            text: 'Open Store',
            web_app: { url: launchUrl },
          },
        }),
      }
    );

    const result = await response.json().catch(() => ({}));

    if (!response.ok || !result.ok || result.result !== true) {
      return res.status(502).json({
        message: 'Telegram rejected the menu update. Please try again.',
      });
    }

    return res.json({
      connected: true,
      username: bot.username,
      botUrl: `https://t.me/${bot.username}`,
      miniAppUrl: launchUrl,
    });
  } catch {
    return res.status(500).json({
      message: 'Could not synchronize Telegram Mini App',
    });
  }
};

export const disconnectStoreBot = async (req, res) => {
  try {
    const store = await Store.findById(req.params.id);
    if (!store) return res.status(404).json({ message: 'Store not found' });
    if (!isOwner(store, req.user)) return res.status(403).json({ message: 'Not authorized' });

    const existing = store.paymentSettings?.telegramBot;
    if (existing?.token) {
      try {
        const plainToken = openKey(existing.token, String(store._id));
        await telegramApi(plainToken, 'deleteWebhook', { drop_pending_updates: false });
      } catch {
        // Continue disconnecting even if the old token was revoked in BotFather
      }
    }

    const nextPaymentSettings = { ...(store.paymentSettings || {}) };
    delete nextPaymentSettings.telegramBot;
    store.paymentSettings = nextPaymentSettings;
    await store.save();

    res.json({
      connected: false,
      username: null,
      botUrl: null,
      miniAppUrl: getLaunchUrl(store),
    });
  } catch {
    res.status(500).json({ message: 'Failed to disconnect Telegram bot' });
  }
};

// @desc    Webhook handler for a store's own separate Telegram bot
// @route   POST /api/stores/:id/telegram-bot/webhook
// @access  Public (verified by X-Telegram-Bot-Api-Secret-Token)
export const handleStoreBotWebhook = async (req, res) => {
  try {
    const store = await Store.findById(req.params.id);
    const botCfg = store?.paymentSettings?.telegramBot;
    if (!store || !botCfg?.token || !botCfg?.webhookSecret) {
      return res.sendStatus(200);
    }

    const expectedSecret = openKey(botCfg.webhookSecret, String(store._id));
    const receivedSecret = String(req.get('x-telegram-bot-api-secret-token') || '');
    const a = Buffer.from(expectedSecret);
    const b = Buffer.from(receivedSecret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.sendStatus(401);
    }

    const msg = req.body?.message;
    if (!msg || !msg.text || msg.chat?.type !== 'private') {
      return res.sendStatus(200);
    }

    const text = msg.text.trim();
    if (/^\/start(\s|$)/.test(text) || /^\/shop(\s|$)/.test(text)) {
      if (process.env.TELEGRAM_VISITOR_TRACKING === 'true') {
        await trackTelegramVisitor(store, msg.from, 'bot_start')
          .catch(() => console.error('Telegram visitor tracking failed'));
      }

      const botToken = openKey(botCfg.token, String(store._id));
      const launchUrl = getLaunchUrl(store);
      await telegramApi(botToken, 'sendMessage', {
        chat_id: msg.chat.id,
        text: `Welcome to <b>${escapeHtml(store.name)}</b>!\n\nTap the button below to browse and shop directly inside Telegram.`,
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [{ text: `🛍️ Open ${store.name}`, web_app: { url: launchUrl } }],
          ],
        },
      }).catch((err) => console.error('Store bot reply failed:', err.message));
    }

    return res.sendStatus(200);
  } catch (err) {
    console.error('Store bot webhook error:', err.message);
    return res.sendStatus(200);
  }
};
