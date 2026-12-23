import { authenticate, tokenStoreId } from '../utils/generateToken.js';

const protect = async (req,res,next) => {
  const token = /^Bearer ([^\s]+)$/.exec(req.get('authorization') || '')?.[1];
  if (!token) return res.sendStatus(401);
  try {
    req.user = await authenticate(token);
  } catch (error) {
    if (!['TokenExpiredError','JsonWebTokenError','NotBeforeError'].includes(error.name)) return next(error);
  }
  if (!req.user) return res.status(401).json({message:'Sign in again'});
  req.authStoreId = tokenStoreId(token);
  next();
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: `Role ${req.user ? req.user.role : 'Unknown'} is not authorized to access this route` });
    }
    next();
  };
};

export { protect, authorize };
