import { groupStatus, manageGroup } from '../controllers/telegramGroupController.js';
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
