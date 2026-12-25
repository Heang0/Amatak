import { socialPhoto } from '../services/socialPhoto.js';
import User from '../models/User.js';
import {
  findStoreTelegramIdentity,
  createStoreTelegramIdentity
} from '../services/storeTelegramIdentity.js';
import Store from '../models/Store.js';
import { openKey } from '../utils/merchantKeys.js';
import { issueSession, normalizeStoreId } from '../utils/generateToken.js';
import { verifyTelegramMiniAppIdentity } from '../utils/telegramMiniAppIdentity.js';
import { consumeTelegramSignature } from '../services/telegramMiniAppReplay.js';

export async function telegramMiniAppLogin(req, res) {
  res.set('Cache-Control', 'no-store');

  console.info(JSON.stringify({
    event: 'mini_app_login_config',
    enabled: process.env.TELEGRAM_MINI_APP_LOGIN === 'true',
    configured: process.env.TELEGRAM_MINI_APP_LOGIN !== undefined,
    nodeEnv: process.env.NODE_ENV
  }));

  if (process.env.TELEGRAM_MINI_APP_LOGIN !== 'true') {
    return res.status(503).json({
      code: 'MINI_APP_LOGIN_DISABLED',
      message: 'Mini App login is unavailable'
    });
  }

  try {
    const storeId = normalizeStoreId(req.body?.storeId);
    const encoded = req.body?.initData;

    const reportFailure = (reason) => {
      console.warn(JSON.stringify({
        event: 'mini_app_auth_failed',
        storeId: storeId || null,
        reason,
      }));
    };


    if (
      !storeId ||
      typeof encoded !== 'string' ||
      encoded.length > 9000 ||
      !/^[A-Za-z0-9_-]+$/.test(encoded)
    ) {
      reportFailure('INVALID_AUTH_DATA');
      return res.status(400).json({
        message: 'Invalid authentication data'
      });
    }

    const headerStore = req.get('X-Amatak-Store-Id');

    if (headerStore && normalizeStoreId(headerStore) !== storeId) {
      reportFailure('INVALID_STORE_SCOPE');
      return res.status(400).json({
        message: 'Invalid store scope'
      });
    }

    const store = await Store.findById(storeId);

    if (!store || store.isActive === false) {
      reportFailure('STORE_NOT_FOUND_OR_INACTIVE');
      return res.status(404).json({
        message: 'Store not found'
      });
    }

    const config = store.paymentSettings?.telegramBot;

    if (!config?.token) {
      reportFailure('BOT_NOT_CONNECTED');
      return res.status(404).json({
        message: 'Telegram bot not connected'
      });
    }

    const botToken = openKey(config.token, storeId);
    const botId = botToken.split(':')[0];

    const initData = Buffer.from(
      encoded,
      'base64url'
    ).toString('utf8');

    const identity = verifyTelegramMiniAppIdentity(
      initData,
      botToken
    );

    if (!identity) {
      reportFailure('SIGNATURE_VERIFICATION_FAILED');
      return res.status(401).json({
        code: 'TELEGRAM_VERIFICATION_FAILED',
        message: 'Please reopen the Telegram Mini App'
      });
    }

    const telegramId = String(identity.id);

    const consumed = await consumeTelegramSignature(
      initData,
      botId
    );

    if (!consumed) {
      reportFailure('REPLAY_OR_SIGNATURE_REJECTED');
      return res.status(409).json({
        code: 'TELEGRAM_AUTH_REPLAY',
        message: 'Please reopen the Mini App to sign in again'
      });
    }

    const name = [
      identity.first_name,
      identity.last_name
    ]
      .filter(value => typeof value === 'string')
      .join(' ')
      .trim()
      .slice(0, 128) || 'Telegram Customer';

    let mapping = await findStoreTelegramIdentity(
      storeId,
      telegramId
    );

    if (!mapping) {
      mapping = await createStoreTelegramIdentity({
        storeId,
        telegramId,
        botId,
        name
      });
    }

    if (!mapping || String(mapping.bot_id) !== botId) {
      return res.status(403).json({
        message: 'Telegram identity scope mismatch'
      });
    }

    const user = await User.findById(mapping.user_id);

    if (!user || user.role !== 'customer') {
      return res.status(403).json({
        message: 'Customer authentication unavailable'
      });
    }

    // Only use a photo from the verified Telegram identity.
    try {
      const photo = socialPhoto(
        user.profilePic,
        identity.photo_url,
        'telegram'
      );

      if (photo && photo !== user.profilePic) {
        user.profilePic = photo;
        await user.save();
      }
    } catch {
      // Optional profile photo must not prevent authentication.
    }

    const token = await issueSession(req, res, user);

    if (typeof token !== 'string') return;

    return res.json({
      status: 'authenticated',
      user: {
        _id: user._id,
        name: user.name,
        email: '',
        role: user.role,
        merchantTelegramCustomer: true,
        profilePic: user.profilePic || '',
        phone: '',
        address: '',
        addresses: [],
        storeId,
        token
      }
    });

  } catch {
    console.error('Telegram Mini App authentication failed');

    return res.status(500).json({
      message: 'Unable to complete Telegram login'
    });
  }
}

