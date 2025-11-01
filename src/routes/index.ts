import { Router } from 'express';
import { MCPController } from '../controllers/MCPController';

const router = Router();
const mcpController = new MCPController();

// MCP Tool Routes
router.get('/tools/find_pros', mcpController.findPros.bind(mcpController));
router.get('/tools/fetch_timeslots', mcpController.fetchTimeslots.bind(mcpController));

// Lead and Appointment Routes
router.post('/leads/capture', mcpController.captureLead.bind(mcpController));
router.post('/appointments/create', mcpController.createAppointment.bind(mcpController));
router.post('/appointments/:id/confirm', mcpController.confirmAppointment.bind(mcpController));

// Health check
router.get('/health', mcpController.healthCheck.bind(mcpController));

export default router;
