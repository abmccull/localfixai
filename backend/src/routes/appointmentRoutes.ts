import { Router } from 'express';
import appointmentController from '../controllers/appointmentController';
import { authenticateToken } from '../middleware/auth';
import { validateBody } from '../middleware/validation';
import { updateAppointmentSchema, assignTechnicianSchema, sendNotificationSchema } from '../utils/validators';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

// Appointment CRUD routes
router.get('/', appointmentController.getAppointments.bind(appointmentController));
router.get('/:id', appointmentController.getAppointment.bind(appointmentController));
router.put('/:id', validateBody(updateAppointmentSchema), appointmentController.updateAppointment.bind(appointmentController));
router.put('/:id/status', appointmentController.updateAppointmentStatus.bind(appointmentController));

// Technician assignment
router.post('/:id/technician', validateBody(assignTechnicianSchema), appointmentController.assignTechnician.bind(appointmentController));

// Notifications
router.post('/:id/notify', validateBody(sendNotificationSchema), appointmentController.sendNotification.bind(appointmentController));

// Appointment actions
router.post('/:id/confirm', appointmentController.confirmAppointment.bind(appointmentController));
router.post('/:id/cancel', appointmentController.cancelAppointment.bind(appointmentController));
router.post('/:id/complete', appointmentController.completeAppointment.bind(appointmentController));

export default router;
