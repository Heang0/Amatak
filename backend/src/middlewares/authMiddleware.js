import { authenticate, tokenStoreId } from '../utils/generateToken.js';
import { storeTelegramIdentity } from '../services/storeTelegramIdentity.js';

const createProtection = (allowTelegramShopping = false) => async (req,res,next) => {
  const token = /^Bearer ([^\s]+)$/.exec(req.get('authorization') || '')?.[1];
  if (!token) return res.sendStatus(401);
  try {
    req.user = await authenticate(token);
  } catch (error) {
    if (!['TokenExpiredError','JsonWebTokenError','NotBeforeError'].includes(error.name)) return next(error);
  }
  if (!req.user) return res.status(401).json({message:'Sign in again'});
  req.authStoreId = tokenStoreId(token);
  req.merchantTelegramCustomer = false;

  if (req.user.role === 'customer') {
    try {
      const scope = await storeTelegramIdentity.getScope(
        String(req.user._id)
      );

      if (scope) {
        if (scope.store_id !== req.authStoreId) {
          return res.sendStatus(403);
        }

        req.merchantTelegramCustomer = true;

        if (!allowTelegramShopping) {
          return res.status(403).json({
            code: 'TRUSTED_AUTH_REQUIRED',
            message: 'Additional trusted authentication is required.'
          });
        }
      }
    } catch (error) {
      return next(error);
    }
  }
  next();
};

const protect = createProtection(false);
const protectShopping = createProtection(true);

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: `Role ${req.user ? req.user.role : 'Unknown'} is not authorized to access this route` });
    }
    next();
  };
};

const requireTrustedCustomer = (req, res, next) => {
  if (req.merchantTelegramCustomer) {
    return res.status(403).json({
      code: 'TRUSTED_AUTH_REQUIRED',
      message: 'Additional trusted authentication is required.'
    });
  }

  next();
};

export { protect, protectShopping, authorize, requireTrustedCustomer };
