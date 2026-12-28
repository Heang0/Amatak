import express from 'express';
import { resolveInventory } from '../controllers/inventoryResolution.js';
import {
  createOrderAndGenerateQR,
  cancelOrderPayment,
  verifyOrderPayment,
  getOrdersForStore,
  getCustomerOrders,
  updateOrderStatus,
  simulateOrderPayment,
  getStoreAnalytics,
  getOrderById,
} from '../controllers/orderController.js';
import { protect, protectShopping, authorize, requireTrustedCustomer } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.post('/', protectShopping, createOrderAndGenerateQR);
router.post('/guest', (req, res, next) => {
  if (process.env.REQUIRE_CUSTOMER_LOGIN === 'true') {
    return res.status(401).json({
      code: 'CUSTOMER_LOGIN_REQUIRED',
      message: 'Please sign in to place an order.'
    });
  }
  next();
}, createOrderAndGenerateQR);

// Simulated receipts must never enter a merchant dashboard.
if (process.env.NODE_ENV === 'test') {
  router.post('/:id/simulate-pay', simulateOrderPayment);
}

router.post('/:id/verify', verifyOrderPayment);
router.post('/:id/cancel', cancelOrderPayment);
router.get('/store', protect, authorize('store_admin', 'superadmin'), getOrdersForStore);
router.get('/customer', protect, authorize('customer'), requireTrustedCustomer, getCustomerOrders);
router.get('/:id', getOrderById); // Public Order Fetch (for Tracking page)
router.post('/:id/resolve-inventory', protect, authorize('store_admin'), resolveInventory);
router.put('/:id/status', protect, authorize('store_admin', 'superadmin'), updateOrderStatus);

export default router;

