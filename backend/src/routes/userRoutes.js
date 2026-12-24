import express from 'express';
import { updateUserProfile, addAddress, updateAddress, deleteAddress, setDefaultAddress, toggleFavorite, getFavorites } from '../controllers/userController.js';
import { protect, requireTrustedCustomer } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.route('/profile')
  .put(protect, requireTrustedCustomer, updateUserProfile);

router.post('/addresses', protect, requireTrustedCustomer, addAddress);
router.put('/addresses/:id', protect, requireTrustedCustomer, updateAddress);
router.delete('/addresses/:id', protect, requireTrustedCustomer, deleteAddress);
router.put('/addresses/:id/default', protect, requireTrustedCustomer, setDefaultAddress);

router.get('/favorites', protect, requireTrustedCustomer, getFavorites);
router.post('/favorites/:productId', protect, requireTrustedCustomer, toggleFavorite);

export default router;
