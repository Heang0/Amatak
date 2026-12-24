import { syncTelegramPhoto } from './socialPhoto.js';
import { pairPurchaseChat } from './purchaseAlerts.js';
import { Bot } from "node-telegram-bot-api";
import Store from "../models/Store.js";
import User from "../models/User.js";
import TelegramSession from "../models/TelegramSession.js";
import crypto from "crypto";
import dotenv from "dotenv";
dotenv.config();

const token = process.env.TELEGRAM_BOT_TOKEN;
const webhookUrl = process.env.TELEGRAM_WEBHOOK_URL; // Only set this on truly serverless hosts (Vercel, etc.)

export const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET ||
  (token && crypto.createHmac("sha256", token).update("amatak-telegram-webhook").digest("hex"));

let bot = null;

// ─── PostgreSQL-backed session helpers ──────
export const createAuthSession = async (storeId, browserKey) => {
  if (!/^[a-f0-9]{24}$/.test(storeId || '') ||
      !/^[a-f0-9]{64}$/.test(browserKey || '')) {
    throw new Error('Invalid login session');
  }

  const sessionId = crypto.randomBytes(16).toString("hex");
  const browserHash = crypto.createHash('sha256')
    .update(browserKey).digest('hex');

  await TelegramSession.create({
    sessionId,
    status: "pending",
    user: { storeId, browserHash },
    expiresAt: new Date(Date.now() + 300000)
  });

  return sessionId;
};

export const getAuthSession = async (sessionId, storeId, browserKey, verificationCode) => {
  if (!/^[a-f0-9]{32}$/.test(sessionId || '') ||
      !/^[a-f0-9]{24}$/.test(storeId || '') ||
      !/^[a-f0-9]{64}$/.test(browserKey || '')) {
    return null;
  }

  const browserHash = crypto.createHash('sha256')
    .update(browserKey).digest('hex');

  const session = await TelegramSession.findOne({
    sessionId,
    expiresAt: { $gt: new Date() }
  });

  if (!session ||
      session.user?.storeId !== storeId ||
      session.user?.browserHash !== browserHash) {
    return null;
  }

  if (session.status === 'authenticated') {
    if (typeof verificationCode !== 'string' ||
        !/^[0-9]{8}$/.test(verificationCode)) {
      return { status: 'verification_required' };
    }

    const codeHash = crypto.createHmac(
        'sha256',
        process.env.TELEGRAM_BOT_TOKEN
      )
      .update(sessionId + ':' + verificationCode)
      .digest('hex');

    const { sql } = await import('../db/index.ts');

    const [attempt] = await sql`
      update telegram_sessions
      set "user" = jsonb_set(
        "user",
        '{attempts}',
        to_jsonb(coalesce(("user"->>'attempts')::int, 0) + 1)
      )
      where session_id = ${sessionId}
        and status = 'authenticated'
        and expires_at > now()
        and "user"->>'storeId' = ${storeId}
        and "user"->>'browserHash' = ${browserHash}
        and coalesce(("user"->>'attempts')::int, 0) < 5
      returning session_id
    `;

    if (!attempt) {
      return { status: 'expired' };
    }

    const [claimed] = await sql`
      delete from telegram_sessions
      where session_id = ${sessionId}
        and status = 'authenticated'
        and expires_at > now()
        and "user"->>'storeId' = ${storeId}
        and "user"->>'browserHash' = ${browserHash}
        and "user"->>'codeHash' = ${codeHash}
      returning "user"
    `;

    if (!claimed) return null;

    return {
      status: 'authenticated',
      user: { _id: claimed.user._id }
    };
  }

  return { status: 'pending' };
};

const resolveUserByTelegram = async (from) => {
  const telegramId = from.id.toString();
  const name =
    [from.first_name, from.last_name].filter(Boolean).join(" ") ||
    from.username ||
    "User";

  const result = await User.findOneAndUpdate(
    { telegramId },
    { $setOnInsert: { name, telegramId, role: "customer" } },
    { upsert: true, returnDocument: "after", runValidators: true, includeResultMetadata: true },
  );
  return { user: result.value, isNew: Boolean(result.lastErrorObject?.upserted) };
};

// ─── Central message processor (used by both polling and webhook) ─────────────
const escapeTelegramHtml = name => name.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export function telegramLoginMessage(name, isNew) {
  const safeName = escapeTelegramHtml(name);
  const title = isNew ? "Account created!" : "Logged in!";
  const greeting = isNew ? "Welcome" : "Welcome back";
  return [
    "✅ <b>" + title + "</b>",
    greeting + ", <b>" + safeName + "</b>!",
    "Return to the website — you're now signed in.",
  ].join("\n\n");
}

export const processTelegramUpdate = async (update, botClient = bot) => {
  const msg = update.message;
  if (!msg || !msg.text) return;

  const chatId = msg.chat.id;
  const text = msg.text.trim();
  const alertMatch = text.match(/^\/start\s+alerts_([a-f0-9]{48})$/);
  if (alertMatch) return pairPurchaseChat(alertMatch[1], msg, botClient);

  // /start store_<slug> — Launch store storefront as a Telegram Mini App
  const storeMatch = text.match(/^\/start\s+store_([a-zA-Z0-9_-]+)$/);
  if (storeMatch && msg.chat.type === "private") {
    try {
      const requestedSlug = storeMatch[1].toLowerCase();
      const store = await Store.findOne({ slug: requestedSlug, isActive: true }).select("name slug customDomain");
      if (!store) {
        return botClient?.sendMessage(chatId, "Store not found or currently unavailable.");
      }

      const appBaseUrl = (process.env.STOREFRONT_BASE_URL || process.env.NEXT_PUBLIC_BASE_URL || "https://amatak-kh.vercel.app").replace(/\/+$/, "");
      const launchUrl = store.customDomain
        ? `https://${store.customDomain.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`
        : `${appBaseUrl}/store/${encodeURIComponent(store.slug)}`;

      return botClient?.sendMessage(
        chatId,
        `Welcome to <b>${escapeTelegramHtml(store.name)}</b>!\n\nTap the button below to browse and shop directly inside Telegram.`,
        {
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: `🛍️ Open ${store.name}`, web_app: { url: launchUrl } }],
            ],
          },
        },
      );
    } catch (err) {
      console.error("Telegram Mini App launch error:", err);
      return botClient?.sendMessage(chatId, "Could not open the store right now. Please try again.");
    }
  }

  // /start login_xxx — 1-click login from deep link
  const loginMatch = text.match(/^\/start\s+login_([a-f0-9]{32})$/);
  if (loginMatch) {
    if (msg.chat.type !== "private" || !msg.from || msg.from.is_bot) return;
    const sessionId = loginMatch[1];
    const session = await TelegramSession.findOne({ sessionId });
    // The website deletes a claimed session. Ignore repeated Telegram deliveries.
    if (session?.status !== "pending") return;
    if (session.expiresAt <= new Date()) {
      return botClient?.sendMessage(
        chatId,
        `⚠️ *Link expired*\n\nThis login link has expired.\n\nPlease go back to the website and tap *"Continue with Telegram"* again.`,
        { parse_mode: "Markdown" },
      );
    }

    try {
      const { user, isNew } = await resolveUserByTelegram(msg.from);
      if (user.role !== "customer") {
        return botClient?.sendMessage(chatId, "Telegram sign-in is for customer accounts only.");
      }

      await syncTelegramPhoto(user, undefined, token);

      const verificationCode = crypto.randomInt(0, 100000000)
        .toString().padStart(8, '0');

      const codeHash = crypto.createHmac(
        'sha256',
        process.env.TELEGRAM_BOT_TOKEN
      )
        .update(sessionId + ':' + verificationCode)
        .digest('hex');

      // Update session to authenticated in DB
      const confirmed = await TelegramSession.findOneAndUpdate(
        { sessionId, status: "pending", expiresAt: { $gt: new Date() } },
        {
          status: "authenticated",
          user: { ...session.user, _id: user._id, codeHash },
        },
      );

      if (!confirmed) return;
      await botClient?.sendMessage(chatId, `Amatak verification code: <code>${verificationCode}</code>

Enter this code in the Amatak login page you opened yourself.

This code expires with your login session. Never share it with anyone.`, {
        parse_mode: "HTML",
      }).catch(err => console.error("Telegram confirmation failed:", err.message));
    } catch (err) {
      console.error("Telegram login error:", err);
      botClient?.sendMessage(chatId, `❌ Something went wrong. Please try again.`);
    }
    return;
  }

  // A plain Start has no login session or proof of store ownership.
  if (text === "/start") {
    if (msg.chat.type !== "private") return;
    try {
      const user = await User.findOne({ telegramId: String(msg.from.id) });
      let message;
      if (user?.role === "store_admin") {
        const stores = await Store.find({ ownerId: user._id });
        if (stores.length === 1) {
          return await botClient?.sendMessage(chatId,
            "Your Telegram is now connected to <b>" + escapeTelegramHtml(stores[0].name) + "</b>.",
            { parse_mode: "HTML" },
          );
        }
        message = "Telegram is linked to your store admin account.";
      } else if (user) {
        message = "Telegram is linked to your account.";
      } else {
        message = "To link your store admin account, open Telegram settings in your dashboard. To sign in as a customer, choose Continue with Telegram on the store website.";
      }
      await botClient?.sendMessage(chatId, "Hello " + (user?.name || msg.from.first_name || "there") + "!\n\n" + message);
    } catch (err) {
      console.error("Error in /start:", err);
    }
    return;
  }

  const link = text.match(/^\/link(?:@\w+)?\s+([A-Za-z0-9_-]{12}|[a-f0-9]{32})$/i);
  if (link && ['group', 'supergroup'].includes(msg.chat.type)) {
    try {
      const store = await Store.findOneAndUpdate(
        { telegramLinkCode: link[1], telegramLinkExpiresAt: { $gt: new Date() } },
        {
          $set: { telegramPending: {
            requestId: crypto.randomUUID(), groupId: String(chatId), name: msg.chat.title || String(chatId),
            expiresAt: new Date(Date.now() + 600000),
          } },
          $unset: { telegramLinkCode: 1, telegramLinkExpiresAt: 1 },
        },
      );
      await botClient?.sendMessage(chatId, store ? '⏳ Waiting for store owner approval in Settings. Group ID: ' + chatId : 'Invalid or expired code. Generate a new code in store settings.');
    } catch (err) { console.error('Group connection failed', err.message); }
  }

};

// ─── Bot initialization ───────────────────────────────────────────────────────
// Use webhook ONLY if TELEGRAM_WEBHOOK_URL is explicitly set (e.g. on Vercel/Cloudflare)
// Render, Railway, DigitalOcean = always-on → polling works great
if (token) {
  const client = new Bot(token);
  bot = {
    sendMessage: (chat_id, text, options = {}) => client.api.sendMessage({ ...options, chat_id, text }),
  };
  if (webhookUrl) {
    client.api.setWebhook({url: webhookUrl + '/api/auth/telegram/webhook', secret_token: webhookSecret})
      .catch(() => console.error('Telegram webhook setup failed'));
  } else if (process.env.TELEGRAM_POLLING !== 'false') {
    client.on('message', ctx => processTelegramUpdate({message: ctx.message})
      .catch(() => console.error('Telegram update failed')));
    client.api.deleteWebhook({drop_pending_updates: false})
      .then(() => client.startPolling())
      .catch(error => {
        const detail = error instanceof Error ? error.message : String(error);
        const safeDetail = detail
          .replaceAll(encodeURIComponent(token), '[REDACTED]')
          .replaceAll(token, '[REDACTED]');
        console.error('Telegram polling stopped:', safeDetail);
      });
  }
} else {
  console.log("⚠️  TELEGRAM_BOT_TOKEN not set. Telegram Bot disabled.");
}

// ─── Send notification helper ─────────────────────────────────────────────────
export const sendTelegramNotification = async (chatId, message, options = { parse_mode: "Markdown" }) => {
  if (!bot || !chatId) return;
  try {
    await bot.sendMessage(chatId, message, options);
  } catch (err) {
    console.error("Failed to send Telegram message:", err.message);
  }
};

export default bot;
