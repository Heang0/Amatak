import { socialPhoto, syncTelegramPhoto } from '../services/socialPhoto.js';
import User from '../models/User.js';
import Store from '../models/Store.js';
import { issueSession, normalizeStoreId, passwordRequirements, validPassword } from '../utils/generateToken.js';
import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';

const publicRole = role => role === undefined || role === 'store_admin' ? 'store_admin' : 'customer';

async function resolveCustomerStore(req, res) {
  const raw = req?.get?.('X-Amatak-Store-Id') ?? req?.body?.storeId ?? req?.query?.storeId;
  if (raw === undefined || raw === null || raw === '') return { ok: true, storeId: null };
  const storeId = normalizeStoreId(String(raw));
  if (!storeId) {
    res.status(400).json({ message: 'Invalid store' });
    return { ok: false, storeId: null };
  }
  const store = await Store.findById(storeId).select('isActive');
  if (!store || store.isActive === false) {
    res.status(404).json({ message: 'Store not found' });
    return { ok: false, storeId: null };
  }
  return { ok: true, storeId };
}

// @desc    Auth user & get token
// @route   POST /api/auth/login
// @access  Public
const authUser = async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email, role: publicRole(req.body.role) });

    if (user && (await user.matchPassword(password))) {
      // SECURITY: Reject superadmin login on the standard auth endpoint
      if (user.role === 'superadmin') {
        return res.status(403).json({ message: 'Superadmins must log in via the superadmin portal.' });
      }
      // Send Telegram login notification if user has linked Telegram account
      if (user.telegramId) {
        try {
          const { sendTelegramNotification } = await import('../services/telegramBot.js');
          const loginTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Phnom_Penh', hour12: false });
          void sendTelegramNotification(
            user.telegramId,
            `🔐 *Login Alert*\n\nHello *${user.name}*! Your account was just signed in.\n\n📅 Time: ${loginTime} (ICT)\n\n_If this wasn't you, please contact us immediately._`
          );
        } catch (notifyErr) {
          console.error('Failed to send telegram login notification:', notifyErr.message);
        }
      }

      let storeId = null;
      if (user.role === 'customer') {
        const scoped = await resolveCustomerStore(req, res);
        if (!scoped.ok) return;
        storeId = scoped.storeId;
      }
      const token = await issueSession(req,res,user);
      if (typeof token !== "string") return;
      res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profilePic: user.profilePic,
        phone: user.phone,
        address: user.address,
        addresses: user.addresses,
        ...(storeId && { storeId }),
        token,
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public (Store Admin registration) / Private (Superadmin creates others)
const registerUser = async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!validPassword(password)) return res.status(400).json({message:passwordRequirements});
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  try {
    const userExists = await User.findOne({ email, role: publicRole(role) });

    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Default to store_admin for public registration, superadmin needs manual DB entry or auth
    const userRole = publicRole(role);
    let storeId = null;
    if (userRole === 'customer') {
      const scoped = await resolveCustomerStore(req, res);
      if (!scoped.ok) return;
      storeId = scoped.storeId;
    }

    const user = await User.create({
      name,
      email,
      password,
      role: userRole,
    });

    if (user) {
      const token = await issueSession(req,res,user);
      if (typeof token !== "string") return;
      res.status(201).json({
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profilePic: user.profilePic,
        phone: user.phone,
        address: user.address,
        addresses: user.addresses,
        ...(storeId && { storeId }),
        token,
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// @desc    Authenticate with Telegram
// @route   POST /api/auth/telegram
// @access  Public
const telegramLogin = async (req, res) => {
  const data = req.body;
  const botToken = process.env.TELEGRAM_BOT_TOKEN;

  if (!botToken) {
    return res.status(500).json({ message: 'Server not configured for Telegram Login' });
  }

  // 1. Verify Hash
  const { hash, ...userData } = data;
  const dataCheckArr = [];
  for (const key in userData) {
    if (userData[key] !== undefined && userData[key] !== null) {
      dataCheckArr.push(`${key}=${userData[key]}`);
    }
  }
  dataCheckArr.sort();
  const dataCheckString = dataCheckArr.join('\n');

  const secretKey = crypto.createHash('sha256').update(botToken).digest();
  const calculatedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  if (typeof hash !== 'string' || !/^[0-9a-f]{64}$/.test(hash) || !crypto.timingSafeEqual(Buffer.from(calculatedHash),Buffer.from(hash))) {
    return res.status(401).json({ message: 'Invalid Telegram authentication' });
  }

  // Accept recent Telegram assertions with limited clock skew.
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(Number(data.auth_date)) || now - data.auth_date > 300 || data.auth_date > now + 30) {
    return res.status(401).json({ message: 'Authentication data expired' });
  }

  try {
    // 3. Find or Create User
    let user = await User.findOne({ telegramId: data.id.toString() });

    if (!user) {
      // Create new customer account automatically
      user = await User.create({
        name: data.first_name + (data.last_name ? ` ${data.last_name}` : ''),
        telegramId: data.id.toString(),
        profilePic: socialPhoto('', data.photo_url, 'telegram'),
        role: 'customer',
      });
    }

    if (user.role !== 'customer') {
      return res.status(403).json({ message: 'Telegram login is for customers only' });
    }

    await syncTelegramPhoto(user, data.photo_url, botToken);

    // 4. Send Telegram Notification
    try {
      const { sendTelegramNotification } = await import('../services/telegramBot.js');
      void sendTelegramNotification(
        data.id.toString(),
        `✅ *Login Successful!*\n\nYou have successfully logged in to *Amatak*.\n\n_If this wasn't you, please secure your account immediately._`
      );
    } catch (err) {
      console.error('Failed to send telegram login notification:', err);
    }

    // 5. Return token
    const scoped = await resolveCustomerStore(req, res);
    if (!scoped.ok) return;
    const token = await issueSession(req,res,user);
    if (typeof token !== "string") return;
    res.json({
      _id: user._id,
      name: user.name,
      email: user.email, // might be undefined
      role: user.role,
      profilePic: user.profilePic,
      phone: user.phone,
      address: user.address,
      addresses: user.addresses,
      ...(scoped.storeId && { storeId: scoped.storeId }),
      token,
    });
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};
// @desc    Link Telegram to existing user account
// @route   PUT /api/auth/telegram/link
// @access  Private
const linkTelegramAccount = async (req, res) => {
  if (req.authStoreId) {
    return res.status(403).json({
      code: 'SCOPED_ACCOUNT_LINK_DISABLED',
      message: 'Account linking is unavailable in store sessions.'
    });
  }
  const data = req.body;
  const botToken = process.env.TELEGRAM_BOT_TOKEN;

  if (!botToken) {
    return res.status(500).json({ message: 'Server not configured for Telegram Login' });
  }

  // 1. Verify Hash
  const { hash, ...userData } = data;
  const dataCheckArr = [];
  for (const key in userData) {
    if (userData[key] !== undefined && userData[key] !== null) {
      dataCheckArr.push(`${key}=${userData[key]}`);
    }
  }
  dataCheckArr.sort();
  const dataCheckString = dataCheckArr.join('\n');

  const secretKey = crypto.createHash('sha256').update(botToken).digest();
  const calculatedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  if (typeof hash !== 'string' || !/^[0-9a-f]{64}$/.test(hash) || !crypto.timingSafeEqual(Buffer.from(calculatedHash),Buffer.from(hash))) {
    return res.status(401).json({ message: 'Invalid Telegram authentication' });
  }

  // Accept recent Telegram assertions with limited clock skew.
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(Number(data.auth_date)) || now - data.auth_date > 300 || data.auth_date > now + 30) {
    return res.status(401).json({ message: 'Authentication data expired' });
  }

  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if telegramId is already linked to another account
    const existingLink = await User.findOne({ telegramId: data.id.toString(), _id: { $ne: req.user._id } });
    if (existingLink) {
      return res.status(400).json({ message: 'This Telegram account is already linked to another user' });
    }

    user.telegramId = data.id.toString();
    user.profilePic = socialPhoto(user.profilePic, data.photo_url, 'telegram');
    await user.save();

    res.json({ message: 'Telegram account linked successfully', telegramId: user.telegramId });
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

const googleClient = new OAuth2Client();

// Warm the library's expiring certificate cache without blocking API startup.
export function warmGoogleCertificates() {
  if (process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) {
    void googleClient.getFederatedSignonCerts().catch(() => {
      console.warn('Google signing keys will be fetched on first login.');
    });
  }
}

// @desc    Authenticate with Google
// @route   POST /api/auth/google
// @access  Public
const googleLogin = async (req, res) => {
  const { credential, accessToken, role } = req.body;

  if (!credential && !accessToken) {
    return res.status(400).json({ message: 'Google credential or accessToken is required' });
  }

  try {
    const clientId = process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) return res.status(503).json({ message: 'Google login is not configured' });
    let profile;
    try {
      if (credential) {
        const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: clientId });
        profile = ticket.getPayload();
      } else {
        const [info, response] = await Promise.all([
          googleClient.getTokenInfo(accessToken),
          fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: 'Bearer ' + accessToken },
            signal: AbortSignal.timeout(8000),
          }),
        ]);
        if (!response.ok || info.aud !== clientId) throw new Error('Invalid access token');
        profile = await response.json();
      }
    } catch {
      return res.status(401).json({ message: 'Could not verify Google login. Please try again.' });
    }
    const { email, name, picture, sub: googleId } = profile;
    if (!email || !googleId || profile.email_verified !== true) {
      return res.status(401).json({ message: 'A verified Google email is required' });
    }
    if (!['customer', 'store_admin'].includes(role)) {
      return res.status(400).json({ message: 'Invalid Google login role' });
    }
    let user = await User.findOne({
      role, $or: [{ googleId }, { email: email.toLowerCase() }]
    });

    if (user) {
      if (user.googleId && user.googleId !== googleId) {
        return res.status(409).json({ message: 'Email linked to a different Google account' });
      }
      // Link googleId and sync profilePic if needed
      let changed = false;
      if (!user.googleId) {
        user.googleId = googleId;
        changed = true;
      }
      const photo = socialPhoto(user.profilePic, picture, 'google');
      if (photo && photo !== user.profilePic) {
        user.profilePic = photo;
        changed = true;
      }
      if (changed) {
        await user.save();
      }
    } else {
      // 2. Create new user
      const userRole = publicRole(role);
      user = await User.create({
        name: name || 'Google User',
        email: email.toLowerCase(),
        googleId,
        profilePic: socialPhoto('', picture, 'google'),
        role: userRole,
      });
    }

    // 3. Return user profile and JWT
    let storeId = null;
    if (user.role === 'customer') {
      const scoped = await resolveCustomerStore(req, res);
      if (!scoped.ok) return;
      storeId = scoped.storeId;
    }
    const token = await issueSession(req,res,user);
    if (typeof token !== "string") return;
    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      profilePic: user.profilePic,
      phone: user.phone,
      address: user.address,
      addresses: user.addresses,
      ...(storeId && { storeId }),
      token,
    });
  } catch (error) {
    console.error('Error in googleLogin:', error);
    res.status(500).json({ message: 'Unable to complete Google login. Please retry.' });
  }
};

// @desc    Create a new Telegram direct bot auth session
// @route   POST /api/auth/telegram/session
// @access  Public
const createTelegramSession = async (req, res) => {
  try {
    const { createAuthSession } = await import('../services/telegramBot.js');
    const scoped = await resolveCustomerStore(req, res);
    if (!scoped.ok) return;

    const browserKey = req.body?.browserKey;

    if (!scoped.storeId ||
        typeof browserKey !== 'string' ||
        !/^[a-f0-9]{64}$/.test(browserKey)) {
      return res.status(400).json({
        message: 'Invalid Telegram login request'
      });
    }

    res.set('Cache-Control', 'no-store');

    const sessionId = await createAuthSession(
      scoped.storeId,
      browserKey
    );
    const botUsername = process.env.TELEGRAM_BOT_USERNAME || process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || 'amatakshop_bot';
    const deepLink = `https://t.me/${botUsername}?start=login_${sessionId}`;
    res.json({ sessionId, deepLink, botUsername });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to create Telegram session' });
  }
};

// @desc    Check status of a Telegram direct bot auth session
// @route   GET /api/auth/telegram/session/:sessionId
// @access  Public
const checkTelegramSession = async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const { sessionId } = req.params;
    const { getAuthSession, sendTelegramNotification } = await import('../services/telegramBot.js');
    const requestedStore = await resolveCustomerStore(req, res);
    if (!requestedStore.ok) return;

    const session = await getAuthSession(
      sessionId,
      requestedStore.storeId,
      req.get('X-Amatak-Browser-Key'),
      req.method === 'POST' ? req.body?.verificationCode : undefined
    );

    if (!session) {
      return res.status(404).json({ status: 'expired', message: 'Session not found or expired' });
    }

    if (session.status === 'authenticated' && session.user?._id) {
      const user = await User.findById(session.user._id).select('-password');
      if (!user) {
        return res.status(401).json({ status: 'expired', message: 'Telegram user no longer exists' });
      }

      if (user.role !== 'customer') {
        return res.status(403).json({ message: 'Telegram login is for customers only' });
      }
      const scoped = await resolveCustomerStore(req, res);
      if (!scoped.ok) return;
      const token = await issueSession(req,res,user);
      if (typeof token !== "string") return;

      // Notify only after successful website authentication.
      const sendWebsiteLoginAlert = async () => {
        if (!user.telegramId) return;

        const ua = String(req.get('user-agent') || '').slice(0, 1024);

        const device =
          /iPhone/i.test(ua) ? 'iPhone' :
          /iPad/i.test(ua) ? 'iPad' :
          /Android/i.test(ua) ? 'Android' :
          /Windows/i.test(ua) ? 'Windows' :
          /Macintosh|Mac OS X/i.test(ua) ? 'macOS' :
          /Linux/i.test(ua) ? 'Linux' :
          'Unknown device';

        const browser =
          /Edg|EdgiOS|EdgA/i.test(ua) ? 'Microsoft Edge' :
          /OPR|Opera/i.test(ua) ? 'Opera' :
          /SamsungBrowser/i.test(ua) ? 'Samsung Internet' :
          /Firefox|FxiOS/i.test(ua) ? 'Firefox' :
          /Chrome|CriOS/i.test(ua) ? 'Chrome' :
          /Safari/i.test(ua) ? 'Safari' :
          'Unknown browser';

        const now = new Date();

        const date = now.toLocaleDateString('en-GB', {
          timeZone: 'Asia/Phnom_Penh',
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        });

        const time = now.toLocaleTimeString('en-US', {
          timeZone: 'Asia/Phnom_Penh',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        });

        const message = [
          '\u2705 <b>Login Successful!</b>',
          '',
          'You have successfully logged in to your Amatak account.',
          '',
          '\u{1F4CB} <b>Login Details</b>',
          '\u{1F310} Platform: Amatak Website',
          '\u{1F4BB} Device: ' + device,
          '\u{1F50E} Browser: ' + browser,
          '\u{1F4C5} Date: ' + date,
          '\u{1F552} Time: ' + time + ' (GMT+7)',
          '',
          '\u26A0\uFE0F <b>Security Notice</b>', '', 'If this was you, no action is required.',
          '',
          "If this wasn't you, please secure your account immediately."
        ].join('\n');

        await sendTelegramNotification(
          user.telegramId,
          message,
          { parse_mode: 'HTML' }
        );
      };


      const loginResponse = res.json({
        status: 'authenticated',
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          profilePic: user.profilePic,
          phone: user.phone,
          address: user.address,
          addresses: user.addresses,
          ...(scoped.storeId && { storeId: scoped.storeId }),
          token,
        },
      });

      void sendWebsiteLoginAlert().catch(() => {
        console.warn('Website login notification failed');
      });

      return loginResponse;
    }

    res.json({
      status: session.status === 'verification_required'
        ? 'verification_required'
        : 'pending'
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to check session' });
  }
};

// @desc    Receive Telegram webhook updates (production)
// @route   POST /api/auth/telegram/webhook
// @access  Public (Telegram servers only)
const telegramWebhook = async (req, res) => {
  try {
    const { processTelegramUpdate, webhookSecret: secret } = await import('../services/telegramBot.js');
    if (!process.env.TELEGRAM_WEBHOOK_URL || !secret ||
        req.get('X-Telegram-Bot-Api-Secret-Token') !== secret) {
      return res.sendStatus(403);
    }
    await processTelegramUpdate(req.body);
    res.sendStatus(200);
  } catch (error) {
    console.error('Webhook error:', error);
    res.sendStatus(200); // Always return 200 to Telegram
  }
};


// @desc    Auth superadmin & get token
// @route   POST /api/auth/superadmin-login
// @access  Public (Secret)
const superAdminLogin = async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email, role: 'superadmin' });

    if (user && (await user.matchPassword(password))) {
      // SECURITY: Strictly require superadmin role
      if (user.role !== 'superadmin') {
        return res.status(403).json({ message: 'Unauthorized. You do not have superadmin privileges.' });
      }

      const token = await issueSession(req,res,user);
      if (typeof token !== "string") return;
      // Send Telegram login notification if user has linked Telegram account
      if (user.telegramId) {
        try {
          const { sendTelegramNotification } = await import('../services/telegramBot.js');
          const loginTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Phnom_Penh', hour12: false });
          void sendTelegramNotification(
            user.telegramId,
            `🚨 *SUPERADMIN Login Alert* 🚨\n\nHello *${user.name}*! Your SUPERADMIN account was just accessed.\n\n📅 Time: ${loginTime} (ICT)\n\n_If this wasn't you, SECURE YOUR ACCOUNT IMMEDIATELY._`
          );
        } catch (notifyErr) {
          console.error('Failed to send telegram login notification:', notifyErr.message);
        }
      }

      res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profilePic: user.profilePic,
        token,
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

export { authUser, superAdminLogin, registerUser, telegramLogin, linkTelegramAccount, googleLogin, createTelegramSession, checkTelegramSession, telegramWebhook };

