import { telegramMiniAppLogin } from '../controllers/telegramMiniAppAuthController.js';
import { forgotPassword, resetPassword } from '../controllers/passwordReset.js';
import { rotateSession } from '../utils/generateToken.js';
import express from 'express';
import { authUser, superAdminLogin, registerUser, telegramLogin, linkTelegramAccount, googleLogin, createTelegramSession, checkTelegramSession, telegramWebhook } from '../controllers/authController.js';
import { protect } from '../middlewares/authMiddleware.js';
import rateLimit from 'express-rate-limit';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // Limit each IP
  message: 'Too many login attempts from this IP, please try again after 15 minutes',
});

const recoveryLimit = { windowMs: 15 * 60 * 1000, max: 5 };
router.post('/forgot-password', rateLimit(recoveryLimit), rateLimit({
  ...recoveryLimit, max: 3, keyGenerator: req => String(req.body?.email || '').trim().toLowerCase().slice(0,254)
}), forgotPassword);
router.post('/reset-password', authLimiter, resetPassword);

router.post('/refresh', rotateSession);
router.post('/logout', rotateSession);
router.post('/register', authLimiter, registerUser);
router.post('/login', authLimiter, authUser);
router.post('/superadmin-login', authLimiter, superAdminLogin);
router.post('/google', authLimiter, googleLogin);
router.post('/telegram', authLimiter, telegramLogin);
router.post('/telegram/mini-app', authLimiter, telegramMiniAppLogin);
router.post('/telegram/session', authLimiter, createTelegramSession);
router.get('/telegram/session/:sessionId', checkTelegramSession);

router.post(
  '/telegram/session/:sessionId/verify',
  rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 5,
    message: 'Too many verification attempts. Please try again later.'
  }),
  checkTelegramSession
);
router.post('/telegram/webhook', telegramWebhook); // Telegram sends updates here in production
router.put('/telegram/link', protect, linkTelegramAccount);

export default router;

