import { Router } from 'express';
import leadController from '../controllers/leadController';
import { authenticateToken } from '../middleware/auth';
import { validateBody } from '../middleware/validation';
import { updateLeadStatusSchema, updateLeadSchema, addLeadNoteSchema } from '../utils/validators';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

// Lead CRUD routes
router.get('/', leadController.getLeads.bind(leadController));
router.get('/:id', leadController.getLead.bind(leadController));
router.put('/:id', validateBody(updateLeadSchema), leadController.updateLead.bind(leadController));
router.put('/:id/status', validateBody(updateLeadStatusSchema), leadController.updateLeadStatus.bind(leadController));
router.delete('/:id', leadController.declineLead.bind(leadController));

// Lead notes
router.get('/:id/notes', leadController.getLeadNotes.bind(leadController));
router.post('/:id/notes', validateBody(addLeadNoteSchema), leadController.addLeadNote.bind(leadController));

// Lead dispute
router.post('/:id/dispute', leadController.disputeLead.bind(leadController));

export default router;
