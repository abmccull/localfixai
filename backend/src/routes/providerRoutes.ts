import { Router } from 'express';
import providerController from '../controllers/providerController';
import { authenticateToken } from '../middleware/auth';
import { validateBody } from '../middleware/validation';
import { updateProviderSchema, updateTerritoriesSchema } from '../utils/validators';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

// Provider info routes
router.get('/:id', providerController.getProvider.bind(providerController));
router.put('/:id', validateBody(updateProviderSchema), providerController.updateProvider.bind(providerController));

// Territory management
router.get('/:id/territories', providerController.getTerritories.bind(providerController));
router.put('/:id/territories', validateBody(updateTerritoriesSchema), providerController.updateTerritories.bind(providerController));

// Document management
router.get('/:id/documents', providerController.getDocuments.bind(providerController));
router.post('/:id/documents', providerController.uploadDocument.bind(providerController));
router.delete('/:id/documents/:documentId', providerController.deleteDocument.bind(providerController));

// Service areas
router.get('/:id/service-areas', providerController.getServiceAreas.bind(providerController));
router.put('/:id/service-areas', providerController.updateServiceAreas.bind(providerController));

export default router;
