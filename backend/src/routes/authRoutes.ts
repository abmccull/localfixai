import { Router } from 'express';
import authController from '../controllers/authController';
import { authenticateToken } from '../middleware/auth';
import { validateBody } from '../middleware/validation';
import { loginSchema, registerSchema } from '../utils/validators';

const router = Router();

// Public routes
router.post('/register', validateBody(registerSchema), authController.register.bind(authController));
router.post('/login', validateBody(loginSchema), authController.login.bind(authController));
router.post('/refresh', authController.refreshToken.bind(authController));

// OAuth routes
router.get('/oauth/initiate', authController.initiateOAuth.bind(authController));
router.get('/oauth/callback', authController.oauthCallback.bind(authController));

// Protected routes
router.get('/me', authenticateToken, authController.getCurrentUser.bind(authController));

export default router;
