import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWTPayload, UserRole } from '../types';
import { UnauthorizedError, ForbiddenError } from '../utils/errors';
import logger from '../utils/logger';
import '../types/express-augmentation';

const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key';

export function generateToken(payload: JWTPayload): string {
  const expiresIn = process.env.JWT_EXPIRES_IN || '15m';
  return jwt.sign(payload, JWT_SECRET, { expiresIn } as jwt.SignOptions);
}

export function generateRefreshToken(payload: JWTPayload): string {
  const refreshSecret = process.env.JWT_REFRESH_SECRET || 'your_refresh_secret_key';
  const expiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
  return jwt.sign(payload, refreshSecret, { expiresIn } as jwt.SignOptions);
}

export function verifyToken(token: string): JWTPayload {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload;
  } catch (error) {
    logger.warn('Token verification failed', { error });
    throw new UnauthorizedError('Invalid or expired token');
  }
}

export function verifyRefreshToken(token: string): JWTPayload {
  try {
    const refreshSecret = process.env.JWT_REFRESH_SECRET || 'your_refresh_secret_key';
    return jwt.verify(token, refreshSecret) as JWTPayload;
  } catch (error) {
    logger.warn('Refresh token verification failed', { error });
    throw new UnauthorizedError('Invalid or expired refresh token');
  }
}

export function authenticateToken(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    throw new UnauthorizedError('No token provided');
  }

  try {
    const payload = verifyToken(token);
    req.user = payload;
    logger.debug('User authenticated', { userId: payload.userId, email: payload.email });
    next();
  } catch (error) {
    next(error);
  }
}

export function authorizeRoles(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedError('User not authenticated');
    }

    if (!allowedRoles.includes(req.user.role as UserRole)) {
      logger.warn('Access denied', {
        userId: req.user.userId,
        role: req.user.role,
        allowedRoles,
      });
      throw new ForbiddenError('You do not have permission to access this resource');
    }

    next();
  };
}

export function authorizeProviderOrg(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    throw new UnauthorizedError('User not authenticated');
  }

  const requestedOrgId = req.params.providerOrgId || req.body.provider_org_id;

  if (!requestedOrgId) {
    return next();
  }

  if (req.user.providerOrgId !== requestedOrgId) {
    logger.warn('Provider org access denied', {
      userId: req.user.userId,
      userOrgId: req.user.providerOrgId,
      requestedOrgId,
    });
    throw new ForbiddenError('You do not have access to this provider organization');
  }

  next();
}
