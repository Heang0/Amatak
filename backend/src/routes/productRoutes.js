import express from 'express';
import {
  getProductImage,
  getProductsByStore,
  getProductByIdOrSlug,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/productController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.route('/')
  .post(protect, createProduct);

router.route('/store/:storeId')
  .get(getProductsByStore);

router.get('/image/:storeId/:id', getProductImage);

router.route('/:id')
  .get(getProductByIdOrSlug)
  .put(protect, updateProduct)
  .delete(protect, deleteProduct);

export default router;
