import { pairPurchaseChat } from './purchaseAlerts.js';
import TelegramBot from "node-telegram-bot-api";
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
export const createAuthSession = async () => {
  const sessionId = crypto.randomBytes(16).toString("hex");
  await TelegramSession.create({ sessionId, status: "pending", expiresAt: new Date(Date.now()+300000) });
  return sessionId;
};

export const getAuthSession = async (sessionId) => {
  const session = await TelegramSession.findOne({ sessionId, expiresAt: { $gt: new Date() } });
  if (!session) return null;
  if (session.status === 'authenticated' && session.id) {
    const { sql } = await import('../db/index.ts');
    const [claimed] = await sql`delete from telegram_sessions where id=${session.id} and expires_at>now() returning id`;
    if (!claimed) return null;
  }
  return { status: session.status, user: session.user };
};

// ─── Helper: resolve or create user by Telegram identity ─────────────────────
const resolveUserByTelegram = async (from) => {
  const telegramId = from.id.toString();
  const name =
    [from.first_name, from.last_name].filter(Boolean).join(" ") ||
    from.username ||
    "User";

  // Avoid two Telegram API calls and never expose bot credentials in avatar URLs.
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

  // /start login_xxx — 1-click login from deep link
  const loginMatch = text.match(/^\/start\s+login_([a-zA-Z0-9_-]+)/);
  if (loginMatch) {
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

      // Update session to authenticated in DB
      const confirmed = await TelegramSession.findOneAndUpdate(
        { sessionId, status: "pending", expiresAt: { $gt: new Date() } },
        {
          status: "authenticated",
          user: { _id: user._id },
        },
      );

      if (!confirmed) return;
      await botClient?.sendMessage(chatId, telegramLoginMessage(user.name, isNew), {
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
  if (webhookUrl) {
    // WEBHOOK MODE: Telegram POSTs updates to our backend URL
    bot = new TelegramBot(token, { webHook: false });
    bot
      .setWebHook(`${webhookUrl}/api/auth/telegram/webhook`, { secret_token: webhookSecret })
      .then(() =>
        console.log(
          `✅ Telegram webhook set: ${webhookUrl}/api/auth/telegram/webhook`,
        ),
      )
      .catch((err) =>
        console.error("Failed to set Telegram webhook:", err.message),
      );
  } else if (process.env.TELEGRAM_POLLING === "false") {
    bot = new TelegramBot(token, { polling: false });
    console.log("Telegram polling disabled");
  } else {
    // POLLING MODE: works on Render, Railway, local dev — any always-on process
    bot = new TelegramBot(token, { polling: true });

    bot.on("message", (msg) => {
      processTelegramUpdate({ message: msg }).catch(console.error);
    });

    bot.on("polling_error", (error) => {
      if (
        error?.message?.includes("409 Conflict") ||
        error?.code === "ETELEGRAM"
      )
        return;
      console.warn("Telegram Polling Warning:", error.message);
    });

    console.log("✅ Telegram bot polling started");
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
