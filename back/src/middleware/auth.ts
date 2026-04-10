import { Request, Response, NextFunction } from 'express';
import jwt, { SignOptions } from 'jsonwebtoken';
import { config } from '../config/env';
import { AppError } from './errorHandler';
import { HTTP_STATUS } from '../config/constants';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      user?: { id: string; email: string };
    }
  }
}

export const authenticate = (req: Request, _res: Response, next: NextFunction) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
      throw new AppError(HTTP_STATUS.UNAUTHORIZED, 'No token provided');
    }

    const decoded = jwt.verify(token, config.JWT_SECRET) as any;
    req.userId = decoded.id;
    req.user = { id: decoded.id, email: decoded.email };
    next();
  } catch (error) {
    throw new AppError(HTTP_STATUS.UNAUTHORIZED, 'Invalid token');
  }
};

export const generateToken = (id: string, email: string): string => {
  return jwt.sign({ id, email }, config.JWT_SECRET, {
    expiresIn: config.JWT_EXPIRY as SignOptions['expiresIn'],
  });
};
