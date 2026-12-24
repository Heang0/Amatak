import Store from '../models/Store.js';
import { openKey } from '../utils/merchantKeys.js';
import { verifyTelegramInitData } from '../utils/telegramInitData.js';
import { trackTelegramVisitor } from '../services/telegramVisitorService.js';

export async function registerTelegramVisitor(req, res) {
  if (process.env.TELEGRAM_VISITOR_TRACKING !== 'true') {
    return res.json({ tracked: false });
  }

  try {
    const encoded = req.body?.initData;

    if (
      typeof encoded !== 'string' ||
      encoded.length > 11000 ||
      !/^[A-Za-z0-9_-]+$/.test(encoded)
    ) {
      return res.status(400).json({
        message: 'Invalid Telegram data'
      });
    }

    const initData = Buffer.from(encoded, 'base64url')
      .toString('utf8');

    const store = await Store.findById(req.params.id);

    if (!store || store.isActive === false) {
      return res.status(404).json({
        message: 'Store not found'
      });
    }

    const botConfig = store.paymentSettings?.telegramBot;

    if (!botConfig?.token) {
      return res.status(404).json({
        message: 'Telegram bot not connected'
      });
    }

    const botToken = openKey(
      botConfig.token,
      String(store._id)
    );

    const user = verifyTelegramInitData(initData, botToken);

    if (!user) {
      return res.status(401).json({
        message: 'Telegram verification failed'
      });
    }

    const result = await trackTelegramVisitor(
      store,
      user,
      'mini_app'
    );

    return res.json({
      tracked: Boolean(result)
    });

  } catch {
    console.error('Telegram visitor registration failed');

    return res.status(500).json({
      message: 'Visitor registration failed'
    });
  }
}
