import { PoolClient } from 'pg';
import database from '../config/database';
import logger from '../utils/logger';
import { AnalyticsEvent } from '../types/analytics-events';

/**
 * Event Ingestion Service
 * Handles writing events to the analytics_event_stream table with idempotency checks
 */

export interface EventIngestionResult {
  success: boolean;
  event_id: string;
  is_duplicate: boolean;
  message: string;
  stored_at?: Date;
}

export interface EventLogRecord {
  id: number;
  event_id: string;
  event_type: string;
  event_timestamp: Date;
  source_system: string | null;
  payload: any;
  processed: boolean;
  processed_at: Date | null;
  created_at: Date;
}

class EventIngestionService {
  /**
   * Check if an event with the given event_id already exists (idempotency check)
   */
  private async checkEventExists(event_id: string, client?: PoolClient): Promise<boolean> {
    const query = `
      SELECT event_id
      FROM analytics_event_stream
      WHERE event_id = $1
      LIMIT 1
    `;

    try {
      const executor = client || database;
      const result = await executor.query(query, [event_id]);
      return result.rows.length > 0;
    } catch (error) {
      logger.error('Error checking event existence', {
        event_id,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Insert event into analytics_event_stream table
   */
  private async insertEvent(
    event: AnalyticsEvent,
    client?: PoolClient
  ): Promise<EventLogRecord> {
    // Extract IDs from event data (safely handling different event types)
    const eventData: any = event.data;
    const lead_id = eventData?.lead_id || null;
    const provider_id = eventData?.provider_id || null;
    const account_id = eventData?.account_id || provider_id; // Use provider_id as account_id if not specified

    const query = `
      INSERT INTO analytics_event_stream (
        event_id,
        event_type,
        event_timestamp,
        lead_id,
        provider_id,
        account_id,
        event_data,
        processed,
        source_system
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;

    const values = [
      event.event_id,
      event.event_type,
      event.event_timestamp,
      lead_id,
      provider_id,
      account_id,
      JSON.stringify(event.data), // Store just the data object
      false, // not processed yet
      event.source_system || null,
    ];

    try {
      const executor = client || database;
      const result = await executor.query(query, values);

      logger.info('Event inserted into analytics_event_stream', {
        event_id: event.event_id,
        event_type: event.event_type,
        lead_id,
        provider_id,
      });

      return result.rows[0];
    } catch (error) {
      logger.error('Error inserting event', {
        event_id: event.event_id,
        event_type: event.event_type,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Ingest a single event with idempotency check
   * Returns success even if duplicate (idempotent behavior)
   */
  async ingestEvent(event: AnalyticsEvent): Promise<EventIngestionResult> {
    const { event_id, event_type } = event;

    try {
      // Check for existing event (idempotency)
      const exists = await this.checkEventExists(event_id);

      if (exists) {
        logger.info('Duplicate event detected (idempotent)', {
          event_id,
          event_type,
        });

        return {
          success: true,
          event_id,
          is_duplicate: true,
          message: 'Event already exists (idempotent)',
        };
      }

      // Insert new event
      const record = await this.insertEvent(event);

      return {
        success: true,
        event_id,
        is_duplicate: false,
        message: 'Event ingested successfully',
        stored_at: record.created_at,
      };
    } catch (error) {
      logger.error('Event ingestion failed', {
        event_id,
        event_type,
        error: error instanceof Error ? error.message : String(error),
      });

      throw new Error(
        `Failed to ingest event: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Ingest multiple events in a transaction
   * All events succeed or all fail together
   */
  async ingestEventBatch(events: AnalyticsEvent[]): Promise<EventIngestionResult[]> {
    const client = await database.connect();
    const results: EventIngestionResult[] = [];

    try {
      await client.query('BEGIN');

      for (const event of events) {
        const { event_id, event_type } = event;

        // Check for existing event (idempotency)
        const exists = await this.checkEventExists(event_id, client);

        if (exists) {
          logger.info('Duplicate event detected in batch (idempotent)', {
            event_id,
            event_type,
          });

          results.push({
            success: true,
            event_id,
            is_duplicate: true,
            message: 'Event already exists (idempotent)',
          });
          continue;
        }

        // Insert new event
        const record = await this.insertEvent(event, client);

        results.push({
          success: true,
          event_id,
          is_duplicate: false,
          message: 'Event ingested successfully',
          stored_at: record.created_at,
        });
      }

      await client.query('COMMIT');

      logger.info('Event batch ingested successfully', {
        total: events.length,
        new_events: results.filter((r) => !r.is_duplicate).length,
        duplicates: results.filter((r) => r.is_duplicate).length,
      });

      return results;
    } catch (error) {
      await client.query('ROLLBACK');

      logger.error('Event batch ingestion failed', {
        total: events.length,
        error: error instanceof Error ? error.message : String(error),
      });

      throw new Error(
        `Failed to ingest event batch: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      client.release();
    }
  }

  /**
   * Get unprocessed events from analytics_event_stream
   * Used by event processing service
   */
  async getUnprocessedEvents(limit: number = 100): Promise<EventLogRecord[]> {
    const query = `
      SELECT *
      FROM analytics_event_stream
      WHERE processed = false
      ORDER BY created_at ASC
      LIMIT $1
    `;

    try {
      const result = await database.query(query, [limit]);

      logger.debug('Retrieved unprocessed events', {
        count: result.rows.length,
      });

      return result.rows;
    } catch (error) {
      logger.error('Error retrieving unprocessed events', {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Mark an event as processed
   */
  async markEventProcessed(event_id: string): Promise<void> {
    const query = `
      UPDATE analytics_event_stream
      SET processed = true, processed_at = NOW()
      WHERE event_id = $1
    `;

    try {
      await database.query(query, [event_id]);

      logger.debug('Event marked as processed', { event_id });
    } catch (error) {
      logger.error('Error marking event as processed', {
        event_id,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Get event by event_id
   */
  async getEventById(event_id: string): Promise<EventLogRecord | null> {
    const query = `
      SELECT *
      FROM analytics_event_stream
      WHERE event_id = $1
    `;

    try {
      const result = await database.query(query, [event_id]);

      if (result.rows.length === 0) {
        return null;
      }

      return result.rows[0];
    } catch (error) {
      logger.error('Error retrieving event by ID', {
        event_id,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}

export default new EventIngestionService();
