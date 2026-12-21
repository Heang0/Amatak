import express from 'express';
import rateLimit from 'express-rate-limit';
import { translateText } from '../controllers/translateController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();
router.post('/', protect, authorize('store_admin'), rateLimit({
  windowMs: 60000, limit: 30, keyGenerator: req => String(req.user._id),
}), translateText);

export default router;
