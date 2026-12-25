import { getTelegramVisitors } from '../controllers/telegramVisitorStatsController.js';
import { registerTelegramVisitor } from '../controllers/telegramVisitorController.js';
import { groupStatus, manageGroup } from '../controllers/telegramGroupController.js';
import { getStoreBotStatus, connectStoreBot, disconnectStoreBot, syncStoreBotMenu, handleStoreBotWebhook } from '../controllers/storeBotController.js';
import express from 'express';
import {
  pairTelegram, savePresets,
  getStores,
  createStore,
  checkStoreSlug,
  updateStore,
  updatePaymentSettings,
  getStoreBySlug,
  getStoreCustomers,
  getStoreSlugByDomain,
  getSitemapData
} from '../controllers/storeController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/seo/sitemap', getSitemapData);

router.route('/')
  .get(protect, getStores)
  .post(protect, authorize('store_admin','superadmin'), createStore);

router.get('/slug/availability', protect, authorize('store_admin','superadmin'), checkStoreSlug);

router.route('/domain/:domain')
  .get(getStoreSlugByDomain);

router.post('/:id/telegram-link', protect, pairTelegram);
router.get('/:id/telegram-link', protect, groupStatus);
router.post('/:id/telegram-link/:action', protect, manageGroup);
router.get('/:id/telegram-bot', protect, getStoreBotStatus);
router.put('/:id/telegram-bot', protect, connectStoreBot);
router.delete('/:id/telegram-bot', protect, disconnectStoreBot);
router.post('/:id/telegram-bot/sync', protect, authorize('store_admin','superadmin'), syncStoreBotMenu);
router.post('/:id/telegram-bot/webhook', handleStoreBotWebhook);
router.post('/:id/telegram-visitors', registerTelegramVisitor);
router.get('/:id/telegram-visitors', protect, getTelegramVisitors);
router.put('/:id/variant-presets', protect, savePresets);

router.route('/:id')
  .put(protect, updateStore);

router.route('/:id/customers')
  .get(protect, getStoreCustomers);

router.route('/:id/payment-settings')
  .put(protect, updatePaymentSettings);

router.route('/:slug')
  .get(getStoreBySlug);

export default router;
