import User from '../models/User.js';
import Store from '../models/Store.js';
import { openKey } from '../utils/merchantKeys.js';
import { issueSession, normalizeStoreId } from '../utils/generateToken.js';
import { verifyTelegramMiniAppIdentity } from '../utils/telegramMiniAppIdentity.js';
import { consumeTelegramSignature } from '../services/telegramMiniAppReplay.js';

export async function telegramMiniAppLogin(req, res) {
  res.set('Cache-Control', 'no-store');

  if (true) { // Disabled until trusted authentication is implemented
    return res.status(503).json({
      code: 'MINI_APP_LOGIN_DISABLED',
      message: 'Mini App login is unavailable'
    });
  }

  try {
    const storeId = normalizeStoreId(req.body?.storeId);
    const encoded = req.body?.initData;
    const createAccount = req.body?.createAccount === true;

    if (
      !storeId ||
      typeof encoded !== 'string' ||
      encoded.length > 9000 ||
      !/^[A-Za-z0-9_-]+$/.test(encoded)
    ) {
      return res.status(400).json({
        message: 'Invalid authentication data'
      });
    }

    const headerStore = req.get('X-Amatak-Store-Id');

    if (headerStore && normalizeStoreId(headerStore) !== storeId) {
      return res.status(400).json({
        message: 'Invalid store scope'
      });
    }

    const store = await Store.findById(storeId);

    if (!store || store.isActive === false) {
      return res.status(404).json({
        message: 'Store not found'
      });
    }

    const config = store.paymentSettings?.telegramBot;

    if (!config?.token) {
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
      return res.status(401).json({
        code: 'TELEGRAM_VERIFICATION_FAILED',
        message: 'Please reopen the Telegram Mini App'
      });
    }

    const telegramId = String(identity.id);

    let user = await User.findOne({ telegramId });

    if (user && user.role !== 'customer') {
      return res.status(403).json({
        message: 'This Telegram account cannot use customer login'
      });
    }

    if (!user && !createAccount) {
      return res.json({
        status: 'registration_required'
      });
    }

    const consumed = await consumeTelegramSignature(
      initData,
      botId
    );

    if (!consumed) {
      return res.status(409).json({
        code: 'TELEGRAM_AUTH_REPLAY',
        message: 'Please reopen the Mini App to sign in again'
      });
    }

    if (!user) {
      const name = [
        identity.first_name,
        identity.last_name
      ]
        .filter(value => typeof value === 'string')
        .join(' ')
        .trim()
        .slice(0, 128) || 'Telegram Customer';

      const result = await User.findOneAndUpdate(
        { telegramId },
        {
          $setOnInsert: {
            name,
            telegramId,
            role: 'customer'
          }
        },
        {
          upsert: true,
          returnDocument: 'after',
          runValidators: true,
          includeResultMetadata: true
        }
      );

      user = result.value;
    }

    if (!user || user.role !== 'customer') {
      return res.status(403).json({
        message: 'Customer authentication unavailable'
      });
    }

    const token = await issueSession(req, res, user);

    if (typeof token !== 'string') return;

    return res.json({
      status: 'authenticated',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email || '',
        role: user.role,
        profilePic: user.profilePic,
        phone: user.phone,
        address: user.address,
        addresses: user.addresses,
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

