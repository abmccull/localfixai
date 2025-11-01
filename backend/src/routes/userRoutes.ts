import { Router } from 'express';
import userController from '../controllers/userController';
import { authenticateToken } from '../middleware/auth';
import { validateBody } from '../middleware/validation';
import { updateProfileSchema, changePasswordSchema, updatePreferencesSchema } from '../utils/validators';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

// User profile routes
router.get('/me', userController.getCurrentUser.bind(userController));
router.put('/me', validateBody(updateProfileSchema), userController.updateProfile.bind(userController));
router.put('/me/password', validateBody(changePasswordSchema), userController.changePassword.bind(userController));

// 2FA routes
router.post('/me/2fa/setup', userController.setup2FA.bind(userController));
router.post('/me/2fa/verify', userController.verify2FA.bind(userController));
router.delete('/me/2fa', userController.disable2FA.bind(userController));

// User preferences
router.get('/me/preferences', userController.getPreferences.bind(userController));
router.put('/me/preferences', validateBody(updatePreferencesSchema), userController.updatePreferences.bind(userController));

export default router;
