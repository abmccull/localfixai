import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWTPayload, UserRole } from '../types';
import { UnauthorizedError, ForbiddenError } from '../utils/errors';
import logger from '../utils/logger';
import '../types/express-augmentation';

function requireSecret(name: 'JWT_SECRET' | 'JWT_REFRESH_SECRET'): string {
  const value = process.env[name];
  if (!value || value.length < 32) {
    throw new Error(`${name} must be set and at least 32 characters`);
  }
  return value;
}

export function generateToken(payload: JWTPayload): string {
  const expiresIn = process.env.JWT_EXPIRES_IN || '15m';
  return jwt.sign(payload, requireSecret('JWT_SECRET'), { expiresIn } as jwt.SignOptions);
}

export function generateRefreshToken(payload: JWTPayload): string {
  const expiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
  return jwt.sign(payload, requireSecret('JWT_REFRESH_SECRET'), { expiresIn } as jwt.SignOptions);
}

export function verifyToken(token: string): JWTPayload {
  try {
    return jwt.verify(token, requireSecret('JWT_SECRET')) as JWTPayload;
  } catch (error) {
    logger.warn('Token verification failed', { error });
    throw new UnauthorizedError('Invalid or expired token');
  }
}

export function verifyRefreshToken(token: string): JWTPayload {
  try {
    return jwt.verify(token, requireSecret('JWT_REFRESH_SECRET')) as JWTPayload;
  } catch (error) {
    logger.warn('Refresh token verification failed', { error });
    throw new UnauthorizedError('Invalid or expired refresh token');
  }
}

export function authenticateToken(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    throw new UnauthorizedError('No token provided');
  }

  try {
    const payload = verifyToken(token);
    req.user = payload;
    logger.debug('User authenticated', { userId: payload.userId });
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

  if (req.user.role !== UserRole.ADMIN && req.user.providerOrgId !== requestedOrgId) {
    logger.warn('Provider org access denied', {
      userId: req.user.userId,
      userOrgId: req.user.providerOrgId,
      requestedOrgId,
    });
    throw new ForbiddenError('You do not have access to this provider organization');
  }

  next();
}

export function assertAccountAccess(
  user: JWTPayload | undefined,
  accountId: string
): void {
  if (!user) {
    throw new UnauthorizedError('User not authenticated');
  }

  if (user.role === UserRole.ADMIN) {
    return;
  }

  if (!user.providerOrgId || user.providerOrgId !== accountId) {
    throw new ForbiddenError('You do not have access to this account');
  }
}
