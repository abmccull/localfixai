import { Request, Response } from 'express';
import eventIngestionService from '../services/eventIngestionService';
import eventProcessingService from '../services/eventProcessingService';
import logger from '../utils/logger';
import { AnalyticsEvent } from '../types/analytics-events';

/**
 * Event Controller
 * Handles HTTP endpoints for event ingestion and processing
 */

class EventController {
  /**
   * POST /v1/ingest/events
   * Ingest a single event
   */
  async ingestEvent(req: Request, res: Response): Promise<void> {
    try {
      const event: AnalyticsEvent = req.body;

      logger.info('Received event ingestion request', {
        event_id: event.event_id,
        event_type: event.event_type,
      });

      // Ingest the event (with idempotency check)
      const result = await eventIngestionService.ingestEvent(event);

      // Return 200 OK for both new and duplicate events (idempotent)
      res.status(200).json({
        success: true,
        message: result.message,
        data: {
          event_id: result.event_id,
          is_duplicate: result.is_duplicate,
          stored_at: result.stored_at,
        },
      });
    } catch (error) {
      logger.error('Event ingestion error', {
        event_id: req.body?.event_id,
        error: error instanceof Error ? error.message : String(error),
      });

      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: 'Failed to ingest event',
      });
    }
  }

  /**
   * POST /v1/ingest/events/batch
   * Ingest multiple events in a single transaction
   */
  async ingestEventBatch(req: Request, res: Response): Promise<void> {
    try {
      const events: AnalyticsEvent[] = req.body.events;

      if (!Array.isArray(events)) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          message: 'Request body must contain an "events" array',
        });
        return;
      }

      if (events.length === 0) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          message: 'Events array cannot be empty',
        });
        return;
      }

      if (events.length > 100) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          message: 'Maximum 100 events per batch',
        });
        return;
      }

      logger.info('Received batch event ingestion request', {
        count: events.length,
      });

      // Ingest the batch
      const results = await eventIngestionService.ingestEventBatch(events);

      const newEvents = results.filter((r) => !r.is_duplicate).length;
      const duplicates = results.filter((r) => r.is_duplicate).length;

      res.status(200).json({
        success: true,
        message: 'Batch ingestion completed',
        data: {
          total: results.length,
          new_events: newEvents,
          duplicates: duplicates,
          results: results,
        },
      });
    } catch (error) {
      logger.error('Batch event ingestion error', {
        error: error instanceof Error ? error.message : String(error),
      });

      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: 'Failed to ingest event batch',
      });
    }
  }

  /**
   * POST /v1/ingest/events/process
   * Manually trigger processing of unprocessed events
   * (Typically this would run on a schedule via a worker)
   */
  async processEvents(req: Request, res: Response): Promise<void> {
    try {
      const limit = parseInt(req.query.limit as string) || 100;

      if (limit < 1 || limit > 1000) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          message: 'Limit must be between 1 and 1000',
        });
        return;
      }

      logger.info('Processing unprocessed events', { limit });

      const results = await eventProcessingService.processUnprocessedEvents(limit);

      const successCount = results.filter((r) => r.success).length;
      const failureCount = results.filter((r) => !r.success).length;

      res.status(200).json({
        success: true,
        message: 'Event processing completed',
        data: {
          total: results.length,
          success: successCount,
          failed: failureCount,
          results: results,
        },
      });
    } catch (error) {
      logger.error('Event processing error', {
        error: error instanceof Error ? error.message : String(error),
      });

      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: 'Failed to process events',
      });
    }
  }

  /**
   * GET /v1/ingest/events/:event_id
   * Get event by event_id
   */
  async getEvent(req: Request, res: Response): Promise<void> {
    try {
      const { event_id } = req.params;

      logger.debug('Retrieving event', { event_id });

      const event = await eventIngestionService.getEventById(event_id);

      if (!event) {
        res.status(404).json({
          success: false,
          error: 'Not found',
          message: 'Event not found',
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: event,
      });
    } catch (error) {
      logger.error('Error retrieving event', {
        event_id: req.params.event_id,
        error: error instanceof Error ? error.message : String(error),
      });

      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: 'Failed to retrieve event',
      });
    }
  }

  /**
   * GET /v1/ingest/events/health
   * Health check endpoint for event ingestion system
   */
  async healthCheck(req: Request, res: Response): Promise<void> {
    try {
      const unprocessed = await eventIngestionService.getUnprocessedEvents(1);

      res.status(200).json({
        success: true,
        status: 'healthy',
        message: 'Event ingestion system operational',
        data: {
          unprocessed_events_exist: unprocessed.length > 0,
        },
      });
    } catch (error) {
      logger.error('Health check failed', {
        error: error instanceof Error ? error.message : String(error),
      });

      res.status(503).json({
        success: false,
        status: 'unhealthy',
        message: 'Event ingestion system unavailable',
      });
    }
  }
}

export default new EventController();
