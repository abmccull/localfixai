import { PoolClient } from 'pg';
import database from '../config/database';
import logger from '../utils/logger';
import eventIngestionService, { EventLogRecord } from './eventIngestionService';
import {
  LeadSubmittedEvent,
  LeadQualifiedEvent,
  ContactAttemptEvent,
  AppointmentBookedEvent,
  JobWonEvent,
  AnalyticsEvent,
} from '../types/analytics-events';

/**
 * Event Processing Service
 * Processes events from events_log and extracts data into appropriate tables
 * Handles deduplication and trace_id relationships
 */

export interface ProcessingResult {
  event_id: string;
  event_type: string;
  success: boolean;
  error?: string;
}

class EventProcessingService {
  /**
   * Process lead_submitted event
   * Insert or update lead record in leads table
   */
  private async processLeadSubmitted(
    event: LeadSubmittedEvent,
    client: PoolClient
  ): Promise<void> {
    const { data } = event;

    // Check if lead already exists
    const checkQuery = `
      SELECT lead_id FROM leads WHERE lead_id = $1
    `;
    const checkResult = await client.query(checkQuery, [data.lead_id]);

    if (checkResult.rows.length > 0) {
      logger.debug('Lead already exists, skipping insert', {
        lead_id: data.lead_id,
      });
      return;
    }

    // Insert lead
    const insertQuery = `
      INSERT INTO leads (
        lead_id,
        user_name,
        user_email,
        user_phone,
        category,
        zip,
        project_summary,
        utm_source,
        utm_medium,
        utm_campaign,
        utm_term,
        utm_content,
        referrer,
        landing_page,
        device_type,
        browser,
        ip_address,
        submitted_at,
        status,
        created_at,
        updated_at
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17, $18, $19, NOW(), NOW()
      )
      ON CONFLICT (lead_id) DO NOTHING
    `;

    const values = [
      data.lead_id,
      data.user_name || null,
      data.user_email || null,
      data.user_phone || null,
      data.category,
      data.zip,
      data.project_summary || null,
      data.utm_source || null,
      data.utm_medium || null,
      data.utm_campaign || null,
      data.utm_term || null,
      data.utm_content || null,
      data.referrer || null,
      data.landing_page || null,
      data.device_type || null,
      data.browser || null,
      data.ip_address || null,
      event.event_timestamp,
      'new', // initial status
    ];

    await client.query(insertQuery, values);

    logger.info('Lead submitted event processed', {
      lead_id: data.lead_id,
    });
  }

  /**
   * Process lead_qualified event
   * Update lead qualification status
   */
  private async processLeadQualified(
    event: LeadQualifiedEvent,
    client: PoolClient
  ): Promise<void> {
    const { data } = event;

    const updateQuery = `
      UPDATE leads
      SET
        is_qualified = $2,
        qualification_timestamp = $3,
        is_spam = $4,
        spam_score = $5,
        spam_reason = $6,
        geo_validated = $7,
        geo_validation_message = $8,
        service_validated = $9,
        service_validation_message = $10,
        lead_score = $11,
        lead_priority = $12,
        status = CASE WHEN $2 = true THEN 'qualified' ELSE 'disqualified' END,
        updated_at = NOW()
      WHERE lead_id = $1
    `;

    const values = [
      data.lead_id,
      data.is_qualified,
      data.qualification_timestamp,
      data.is_spam,
      data.spam_score || null,
      data.spam_reason || null,
      data.geo_validated,
      data.geo_validation_message || null,
      data.service_validated,
      data.service_validation_message || null,
      data.lead_score || null,
      data.lead_priority || null,
    ];

    const result = await client.query(updateQuery, values);

    if (result.rowCount === 0) {
      logger.warn('Lead not found for qualification update', {
        lead_id: data.lead_id,
      });
    } else {
      logger.info('Lead qualified event processed', {
        lead_id: data.lead_id,
        is_qualified: data.is_qualified,
      });
    }
  }

  /**
   * Process contact_attempt event
   * Insert contact attempt record
   */
  private async processContactAttempt(
    event: ContactAttemptEvent,
    client: PoolClient
  ): Promise<void> {
    const { data } = event;

    // Check if contact attempt already exists by matching lead_id, provider_id, and timestamp
    const checkQuery = `
      SELECT id FROM contact_attempts
      WHERE lead_id = $1
        AND provider_id = $2
        AND contact_timestamp = $3
    `;
    const checkResult = await client.query(checkQuery, [
      data.lead_id,
      data.provider_id,
      data.contact_timestamp,
    ]);

    if (checkResult.rows.length > 0) {
      logger.debug('Contact attempt already exists, skipping insert', {
        lead_id: data.lead_id,
        provider_id: data.provider_id,
      });
      return;
    }

    // Insert contact attempt
    const insertQuery = `
      INSERT INTO contact_attempts (
        lead_id,
        provider_id,
        contact_method,
        contact_timestamp,
        contact_status,
        contact_duration_seconds,
        is_first_contact,
        time_since_lead_submitted_minutes,
        lead_responded,
        response_timestamp,
        response_method,
        notes,
        created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
    `;

    const values = [
      data.lead_id,
      data.provider_id,
      data.contact_method,
      data.contact_timestamp,
      data.contact_status,
      data.contact_duration_seconds || null,
      data.is_first_contact || null,
      data.time_since_lead_submitted_minutes || null,
      data.lead_responded || null,
      data.response_timestamp || null,
      data.response_method || null,
      data.notes || null,
    ];

    await client.query(insertQuery, values);

    // Update lead status if this is a successful contact
    if (data.contact_status === 'connected') {
      await client.query(
        `
        UPDATE leads
        SET status = 'contacted', updated_at = NOW()
        WHERE lead_id = $1 AND status IN ('new', 'qualified')
      `,
        [data.lead_id]
      );
    }

    logger.info('Contact attempt event processed', {
      lead_id: data.lead_id,
      provider_id: data.provider_id,
      contact_status: data.contact_status,
    });
  }

  /**
   * Process appointment_booked event
   * Insert appointment record
   */
  private async processAppointmentBooked(
    event: AppointmentBookedEvent,
    client: PoolClient
  ): Promise<void> {
    const { data } = event;

    // Check if appointment already exists
    const checkQuery = `
      SELECT appointment_id FROM appointments WHERE appointment_id = $1
    `;
    const checkResult = await client.query(checkQuery, [data.appointment_id]);

    if (checkResult.rows.length > 0) {
      logger.debug('Appointment already exists, skipping insert', {
        appointment_id: data.appointment_id,
      });
      return;
    }

    // Insert appointment
    const insertQuery = `
      INSERT INTO appointments (
        appointment_id,
        lead_id,
        provider_id,
        start_time,
        end_time,
        visit_type,
        booked_timestamp,
        estimated_value,
        status,
        created_at,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
      ON CONFLICT (appointment_id) DO NOTHING
    `;

    const values = [
      data.appointment_id,
      data.lead_id,
      data.provider_id,
      data.start_time,
      data.end_time,
      data.visit_type,
      data.booked_timestamp,
      data.estimated_value || null,
      'scheduled', // initial status
    ];

    await client.query(insertQuery, values);

    // Update lead status
    await client.query(
      `
      UPDATE leads
      SET status = 'appointment_booked', updated_at = NOW()
      WHERE lead_id = $1
    `,
      [data.lead_id]
    );

    logger.info('Appointment booked event processed', {
      appointment_id: data.appointment_id,
      lead_id: data.lead_id,
    });
  }

  /**
   * Process job_won event
   * Insert job record and update lead/appointment status
   */
  private async processJobWon(
    event: JobWonEvent,
    client: PoolClient
  ): Promise<void> {
    const { data } = event;

    // Check if job already exists
    const checkQuery = `
      SELECT job_id FROM jobs WHERE job_id = $1
    `;
    const checkResult = await client.query(checkQuery, [data.job_id]);

    if (checkResult.rows.length > 0) {
      logger.debug('Job already exists, skipping insert', {
        job_id: data.job_id,
      });
      return;
    }

    // Insert job
    const insertQuery = `
      INSERT INTO jobs (
        job_id,
        lead_id,
        appointment_id,
        provider_id,
        job_type,
        won_timestamp,
        estimated_value,
        actual_value,
        deposit_amount,
        customer_rating,
        customer_feedback,
        status,
        created_at,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW())
      ON CONFLICT (job_id) DO NOTHING
    `;

    const values = [
      data.job_id,
      data.lead_id,
      data.appointment_id || null,
      data.provider_id,
      data.job_type,
      data.won_timestamp,
      data.estimated_value || null,
      data.actual_value || null,
      data.deposit_amount || null,
      data.customer_rating || null,
      data.customer_feedback || null,
      'won', // status
    ];

    await client.query(insertQuery, values);

    // Update lead status
    await client.query(
      `
      UPDATE leads
      SET status = 'won', updated_at = NOW()
      WHERE lead_id = $1
    `,
      [data.lead_id]
    );

    // Update appointment status if appointment_id provided
    if (data.appointment_id) {
      await client.query(
        `
        UPDATE appointments
        SET status = 'completed', updated_at = NOW()
        WHERE appointment_id = $1
      `,
        [data.appointment_id]
      );
    }

    logger.info('Job won event processed', {
      job_id: data.job_id,
      lead_id: data.lead_id,
    });
  }

  /**
   * Process a single event based on its type
   */
  private async processEventByType(
    event: AnalyticsEvent,
    client: PoolClient
  ): Promise<void> {
    switch (event.event_type) {
      case 'lead_submitted':
        await this.processLeadSubmitted(event as LeadSubmittedEvent, client);
        break;

      case 'lead_qualified':
        await this.processLeadQualified(event as LeadQualifiedEvent, client);
        break;

      case 'contact_attempt':
        await this.processContactAttempt(event as ContactAttemptEvent, client);
        break;

      case 'appointment_booked':
        await this.processAppointmentBooked(event as AppointmentBookedEvent, client);
        break;

      case 'job_won':
        await this.processJobWon(event as JobWonEvent, client);
        break;

      default:
        logger.warn('Unknown event type, skipping processing', {
          event_type: event.event_type,
          event_id: event.event_id,
        });
    }
  }

  /**
   * Process a single event from events_log
   */
  async processEvent(eventRecord: EventLogRecord): Promise<ProcessingResult> {
    const client = await database.connect();

    try {
      await client.query('BEGIN');

      const event: AnalyticsEvent = eventRecord.payload;

      // Process the event based on its type
      await this.processEventByType(event, client);

      // Mark event as processed
      await eventIngestionService.markEventProcessed(eventRecord.event_id);

      await client.query('COMMIT');

      logger.info('Event processed successfully', {
        event_id: eventRecord.event_id,
        event_type: eventRecord.event_type,
      });

      return {
        event_id: eventRecord.event_id,
        event_type: eventRecord.event_type,
        success: true,
      };
    } catch (error) {
      await client.query('ROLLBACK');

      logger.error('Event processing failed', {
        event_id: eventRecord.event_id,
        event_type: eventRecord.event_type,
        error: error instanceof Error ? error.message : String(error),
      });

      return {
        event_id: eventRecord.event_id,
        event_type: eventRecord.event_type,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    } finally {
      client.release();
    }
  }

  /**
   * Process all unprocessed events
   * Returns results for each event processed
   */
  async processUnprocessedEvents(limit: number = 100): Promise<ProcessingResult[]> {
    try {
      const events = await eventIngestionService.getUnprocessedEvents(limit);

      if (events.length === 0) {
        logger.debug('No unprocessed events found');
        return [];
      }

      logger.info('Processing unprocessed events', {
        count: events.length,
      });

      const results: ProcessingResult[] = [];

      for (const event of events) {
        const result = await this.processEvent(event);
        results.push(result);
      }

      const successCount = results.filter((r) => r.success).length;
      const failureCount = results.filter((r) => !r.success).length;

      logger.info('Finished processing events', {
        total: results.length,
        success: successCount,
        failed: failureCount,
      });

      return results;
    } catch (error) {
      logger.error('Error processing unprocessed events', {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}

export default new EventProcessingService();
