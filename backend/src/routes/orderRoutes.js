import express from 'express';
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
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.post('/', protect, createOrderAndGenerateQR);
router.post('/guest', createOrderAndGenerateQR);

// Disable simulate payment endpoint in production
if (process.env.NODE_ENV !== 'production') {
  router.post('/:id/simulate-pay', simulateOrderPayment);
}

router.post('/:id/verify', verifyOrderPayment);
router.post('/:id/cancel', cancelOrderPayment);
router.get('/store', protect, getOrdersForStore);
router.get('/customer', protect, getCustomerOrders);
router.get('/:id', getOrderById); // Public Order Fetch (for Tracking page)
router.put('/:id/status', protect, updateOrderStatus);

export default router;
