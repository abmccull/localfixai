import { Pool } from 'pg';
import pool from '../config/database';
import logger from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

/**
 * Event types tracked by the analytics system
 */
export enum EventType {
  // Consumer events
  SEARCH_QUERY = 'search_query',
  PROVIDER_IMPRESSION = 'provider_impression',
  CARD_CLICK = 'card_click',
  SLOT_VIEW = 'slot_view',
  SLOT_SELECTED = 'slot_selected',
  BOOKING_CREATED = 'booking_created',
  BOOKING_CANCELLED = 'booking_cancelled',

  // Provider events
  LEAD_VIEWED = 'lead_viewed',
  LEAD_CONFIRMED = 'lead_confirmed',
  LEAD_REJECTED = 'lead_rejected',
  APPOINTMENT_RESCHEDULED = 'appointment_rescheduled',
  APPOINTMENT_COMPLETED = 'appointment_completed',
  DISPUTE_CREATED = 'dispute_created',
  DISPUTE_RESOLVED = 'dispute_resolved',

  // System events
  API_CALL = 'api_call',
  TOOL_INVOCATION = 'tool_invocation',
  ERROR_OCCURRED = 'error_occurred',
  EXTERNAL_API_CALL = 'external_api_call',
}

/**
 * Interface for analytics event data
 */
export interface AnalyticsEvent {
  eventType: EventType;
  providerId?: string;
  leadId?: string;
  userId?: string;
  sessionId?: string;
  metadata?: Record<string, any>;
}

/**
 * Service for tracking and storing analytics events
 */
class EventsService {
  private db: typeof pool;

  constructor() {
    this.db = pool;
  }

  /**
   * Track a single analytics event
   */
  async trackEvent(event: AnalyticsEvent): Promise<string> {
    try {
      const query = `
        INSERT INTO analytics_events (
          id, event_type, provider_id, lead_id, user_id, session_id, metadata, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
        RETURNING id
      `;

      const eventId = uuidv4();
      const values = [
        eventId,
        event.eventType,
        event.providerId || null,
        event.leadId || null,
        event.userId || null,
        event.sessionId || null,
        JSON.stringify(event.metadata || {}),
      ];

      const result = await this.db.query(query, values);

      logger.info('Analytics event tracked', {
        eventId,
        eventType: event.eventType,
        providerId: event.providerId,
        leadId: event.leadId,
      });

      return result.rows[0].id;
    } catch (error) {
      logger.error('Failed to track analytics event', {
        error: error instanceof Error ? error.message : 'Unknown error',
        event,
      });
      throw error;
    }
  }

  /**
   * Track multiple events in a batch operation
   */
  async trackEventsBatch(events: AnalyticsEvent[]): Promise<string[]> {
    if (events.length === 0) {
      return [];
    }

    const client = await this.db.connect();
    const eventIds: string[] = [];

    try {
      await client.query('BEGIN');

      for (const event of events) {
        const eventId = uuidv4();
        const query = `
          INSERT INTO analytics_events (
            id, event_type, provider_id, lead_id, user_id, session_id, metadata, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
        `;

        const values = [
          eventId,
          event.eventType,
          event.providerId || null,
          event.leadId || null,
          event.userId || null,
          event.sessionId || null,
          JSON.stringify(event.metadata || {}),
        ];

        await client.query(query, values);
        eventIds.push(eventId);
      }

      await client.query('COMMIT');

      logger.info('Batch analytics events tracked', {
        count: events.length,
        eventIds,
      });

      return eventIds;
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Failed to track batch analytics events', {
        error: error instanceof Error ? error.message : 'Unknown error',
        eventCount: events.length,
      });
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Track provider impression event
   */
  async trackProviderImpression(
    providerId: string,
    sessionId: string,
    metadata?: Record<string, any>
  ): Promise<string> {
    return this.trackEvent({
      eventType: EventType.PROVIDER_IMPRESSION,
      providerId,
      sessionId,
      metadata,
    });
  }

  /**
   * Track card click event
   */
  async trackCardClick(
    providerId: string,
    sessionId: string,
    leadId?: string,
    metadata?: Record<string, any>
  ): Promise<string> {
    return this.trackEvent({
      eventType: EventType.CARD_CLICK,
      providerId,
      leadId,
      sessionId,
      metadata,
    });
  }

  /**
   * Track slot selection event
   */
  async trackSlotSelected(
    providerId: string,
    leadId: string,
    sessionId: string,
    metadata?: Record<string, any>
  ): Promise<string> {
    return this.trackEvent({
      eventType: EventType.SLOT_SELECTED,
      providerId,
      leadId,
      sessionId,
      metadata,
    });
  }

  /**
   * Track booking creation event
   */
  async trackBookingCreated(
    providerId: string,
    leadId: string,
    sessionId: string,
    metadata?: Record<string, any>
  ): Promise<string> {
    return this.trackEvent({
      eventType: EventType.BOOKING_CREATED,
      providerId,
      leadId,
      sessionId,
      metadata,
    });
  }

  /**
   * Track search query event
   */
  async trackSearchQuery(
    sessionId: string,
    metadata?: Record<string, any>
  ): Promise<string> {
    return this.trackEvent({
      eventType: EventType.SEARCH_QUERY,
      sessionId,
      metadata,
    });
  }

  /**
   * Get events by type within a date range
   */
  async getEventsByType(
    eventType: EventType,
    startDate: Date,
    endDate: Date
  ): Promise<any[]> {
    try {
      const query = `
        SELECT *
        FROM analytics_events
        WHERE event_type = $1
          AND created_at BETWEEN $2 AND $3
        ORDER BY created_at DESC
      `;

      const result = await this.db.query(query, [eventType, startDate, endDate]);
      return result.rows;
    } catch (error) {
      logger.error('Failed to retrieve events by type', {
        error: error instanceof Error ? error.message : 'Unknown error',
        eventType,
      });
      throw error;
    }
  }

  /**
   * Get events for a specific provider within a date range
   */
  async getProviderEvents(
    providerId: string,
    startDate: Date,
    endDate: Date
  ): Promise<any[]> {
    try {
      const query = `
        SELECT *
        FROM analytics_events
        WHERE provider_id = $1
          AND created_at BETWEEN $2 AND $3
        ORDER BY created_at DESC
      `;

      const result = await this.db.query(query, [providerId, startDate, endDate]);
      return result.rows;
    } catch (error) {
      logger.error('Failed to retrieve provider events', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId,
      });
      throw error;
    }
  }

  /**
   * Get events for a specific session
   */
  async getSessionEvents(sessionId: string): Promise<any[]> {
    try {
      const query = `
        SELECT *
        FROM analytics_events
        WHERE session_id = $1
        ORDER BY created_at ASC
      `;

      const result = await this.db.query(query, [sessionId]);
      return result.rows;
    } catch (error) {
      logger.error('Failed to retrieve session events', {
        error: error instanceof Error ? error.message : 'Unknown error',
        sessionId,
      });
      throw error;
    }
  }

  /**
   * Get event count by type for a date range
   */
  async getEventCountByType(
    startDate: Date,
    endDate: Date
  ): Promise<Record<string, number>> {
    try {
      const query = `
        SELECT event_type, COUNT(*) as count
        FROM analytics_events
        WHERE created_at BETWEEN $1 AND $2
        GROUP BY event_type
        ORDER BY count DESC
      `;

      const result = await this.db.query(query, [startDate, endDate]);

      const counts: Record<string, number> = {};
      result.rows.forEach((row) => {
        counts[row.event_type] = parseInt(row.count, 10);
      });

      return counts;
    } catch (error) {
      logger.error('Failed to get event count by type', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Delete events older than specified days (data retention)
   */
  async deleteOldEvents(daysToRetain: number): Promise<number> {
    try {
      const query = `
        DELETE FROM analytics_events
        WHERE created_at < NOW() - INTERVAL '${daysToRetain} days'
      `;

      const result = await this.db.query(query);
      const deletedCount = result.rowCount || 0;

      logger.info('Old analytics events deleted', {
        daysToRetain,
        deletedCount,
      });

      return deletedCount;
    } catch (error) {
      logger.error('Failed to delete old events', {
        error: error instanceof Error ? error.message : 'Unknown error',
        daysToRetain,
      });
      throw error;
    }
  }
}

export default new EventsService();
