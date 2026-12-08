import { Request, Response, NextFunction } from 'express';
import jwt, { SignOptions } from 'jsonwebtoken';
import { config } from '../config/env';
import { AppError } from './errorHandler';
import { HTTP_STATUS, ERROR_MESSAGES } from '../config/constants';
import { userModel } from '../models/User';
import { TokenScope, UserRole } from '../types';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      user?: { id: string; email: string; role: UserRole };
      tokenScope?: TokenScope;
    }
  }
}

const ACTIVITY_TOUCH_INTERVAL_MS = 5 * 60 * 1000;

// The account is loaded on every request, so blocking, deleting or changing the
// role of a user takes effect immediately instead of when their token expires.
export const authenticate = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
      throw new AppError(HTTP_STATUS.UNAUTHORIZED, 'No token provided');
    }

    let decoded: { id?: string; scope?: string };
    try {
      decoded = jwt.verify(token, config.JWT_SECRET) as { id?: string; scope?: string };
    } catch {
      throw new AppError(HTTP_STATUS.UNAUTHORIZED, 'Invalid token');
    }

    const user = decoded.id ? await userModel.findById(decoded.id).catch(() => undefined) : undefined;
    if (!user) {
      throw new AppError(HTTP_STATUS.UNAUTHORIZED, 'Invalid token');
    }

    if (user.status === 'blocked') {
      throw new AppError(HTTP_STATUS.FORBIDDEN, ERROR_MESSAGES.ACCOUNT_BLOCKED);
    }

    if (!user.lastActiveAt || Date.now() - user.lastActiveAt.getTime() > ACTIVITY_TOUCH_INTERVAL_MS) {
      void userModel.touch(user.id).catch(() => undefined);
    }

    req.userId = user.id;
    req.user = { id: user.id, email: user.email, role: user.role };
    req.tokenScope = decoded.scope === 'admin' ? 'admin' : 'user';
    next();
  } catch (error) {
    next(error);
  }
};

const adminOrigins = config.ADMIN_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Three independent checks, on every admin request:
//  1. the token was issued by the admin login (a token from the user site is
//     refused even when the account is an admin),
//  2. a browser request comes from the admin site, not the user site,
//  3. the account still has the admin role right now (loaded in authenticate).
export const requireAdmin = (req: Request, _res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  const fromAdminSite = !origin || adminOrigins.includes(origin);

  if (req.tokenScope !== 'admin' || !fromAdminSite || req.user?.role !== 'admin') {
    next(new AppError(HTTP_STATUS.FORBIDDEN, ERROR_MESSAGES.ADMIN_ONLY));
    return;
  }

  next();
};

export const generateToken = (id: string, email: string, scope: TokenScope = 'user'): string => {
  return jwt.sign({ id, email, scope }, config.JWT_SECRET, {
    expiresIn: config.JWT_EXPIRY as SignOptions['expiresIn'],
  });
};
