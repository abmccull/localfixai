import { Router } from 'express';
import eventController from '../controllers/eventController';
import { validateEvent } from '../middleware/eventValidation';
import { authenticateIngest } from '../middleware/ingestAuth';

const router = Router();

router.use(authenticateIngest);

router.post(
  '/events',
  validateEvent,
  eventController.ingestEvent.bind(eventController)
);

router.post(
  '/events/batch',
  eventController.ingestEventBatch.bind(eventController)
);

router.post(
  '/events/process',
  eventController.processEvents.bind(eventController)
);

router.get(
  '/events/:event_id',
  eventController.getEvent.bind(eventController)
);

router.get(
  '/health',
  eventController.healthCheck.bind(eventController)
);

export default router;
