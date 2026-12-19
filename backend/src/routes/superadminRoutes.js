import { purchaseChat } from '../services/purchaseAlerts.js';
import express from 'express';
import { protect, authorize } from '../middlewares/authMiddleware.js';
import { getDashboardStats, toggleStoreStatus, getAllUsers, updateStoreDomain } from '../controllers/superadminController.js';

const router = express.Router();

const alerts = (req, res, next) => purchaseChat(req, res).catch(error => {
  if (error.code === '42P01') {
    return res.status(424).json({ message: 'Telegram setup requires database migration 0004_subscription_alerts.sql.' });
  }
  next(error);
});
router.route('/purchase-alerts')
  .all(protect, authorize('superadmin'))
  .get(alerts).post(alerts).delete(alerts);

router.route('/dashboard')
  .get(protect, authorize('superadmin'), getDashboardStats);

router.route('/stores/:id/toggle')
  .put(protect, authorize('superadmin'), toggleStoreStatus);

router.route('/stores/:id/domain')
  .put(protect, authorize('superadmin'), updateStoreDomain);

router.route('/users')
  .get(protect, authorize('superadmin'), getAllUsers);

export default router;
