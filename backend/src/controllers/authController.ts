import { Request, Response, NextFunction } from 'express';
import authService from '../services/authService';
import { verifyRefreshToken, generateToken } from '../middleware/auth';
import { JWTPayload } from '../types';
import logger from '../utils/logger';
import '../types/express-augmentation';

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password, role, provider_org_id } = req.body;
      const assignedRole = role === 'Dispatcher' || role === 'Tech' ? role : 'Owner';

      const result = await authService.register(email, password, assignedRole, provider_org_id);

      res.status(201).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body;

      const result = await authService.login(email, password);

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async initiateOAuth(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (process.env.OAUTH_ENABLED !== 'true') {
        res.status(501).json({
          status: 'error',
          message: 'OAuth login is not enabled',
        });
        return;
      }

      const result = await authService.initiateOAuthFlow();

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async oauthCallback(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (process.env.OAUTH_ENABLED !== 'true') {
        res.status(501).json({
          status: 'error',
          message: 'OAuth login is not enabled',
        });
        return;
      }

      const { code, state } = req.query;

      if (!code || !state) {
        throw new Error('Missing code or state parameter');
      }

      const result = await authService.handleOAuthCallback(
        code as string,
        state as string
      );

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async refreshToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        throw new Error('Refresh token is required');
      }

      const payload = verifyRefreshToken(refreshToken);

      // Create a clean payload without exp, iat, and other JWT claims
      const cleanPayload: JWTPayload = {
        userId: payload.userId,
        email: payload.email,
        role: payload.role,
        providerOrgId: payload.providerOrgId,
      };

      const newToken = generateToken(cleanPayload);

      logger.info('Token refreshed', { userId: payload.userId });

      res.status(200).json({
        status: 'success',
        data: {
          token: newToken,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async getCurrentUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new Error('User not authenticated');
      }

      const user = await authService.findUserById(req.user.userId);

      if (!user) {
        throw new Error('User not found');
      }

      res.status(200).json({
        status: 'success',
        data: {
          id: user.id,
          email: user.email,
          role: user.role,
          provider_org_id: user.provider_org_id,
          created_at: user.created_at,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new AuthController();
