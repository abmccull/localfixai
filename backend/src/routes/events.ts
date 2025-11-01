import { Router } from 'express';
import eventController from '../controllers/eventController';
import { validateEvent } from '../middleware/eventValidation';

/**
 * Event Ingestion Routes
 * Endpoints for the event ingestion API
 */

const router = Router();

/**
 * POST /ingest/events
 * Ingest a single event
 * Validates event payload and ensures idempotency
 */
router.post(
  '/events',
  validateEvent,
  eventController.ingestEvent.bind(eventController)
);

/**
 * POST /ingest/events/batch
 * Ingest multiple events in a transaction
 * Note: Batch validation not implemented yet - would need array validation
 */
router.post(
  '/events/batch',
  eventController.ingestEventBatch.bind(eventController)
);

/**
 * POST /ingest/events/process
 * Manually trigger processing of unprocessed events
 * Query params: ?limit=100
 */
router.post(
  '/events/process',
  eventController.processEvents.bind(eventController)
);

/**
 * GET /ingest/events/:event_id
 * Retrieve a specific event by event_id
 */
router.get(
  '/events/:event_id',
  eventController.getEvent.bind(eventController)
);

/**
 * GET /ingest/events/health
 * Health check for event ingestion system
 */
router.get(
  '/health',
  eventController.healthCheck.bind(eventController)
);

export default router;
