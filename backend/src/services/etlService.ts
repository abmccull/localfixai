import { Pool, PoolClient } from 'pg';
import pool from '../config/database';
import logger from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

/**
 * ETL Service - Core business logic for processing events and populating analytics warehouse
 *
 * This service orchestrates the ETL pipeline:
 * 1. Event Processing - Extract raw events from analytics_event_stream
 * 2. Qualification - Apply business rules (geo/service validation, spam detection)
 * 3. Attribution - Resolve lead source using last-touch attribution
 * 4. Aggregation - Compute daily metrics and populate fact tables
 * 5. View Refresh - Update materialized views for fast dashboard queries
 */

export interface ETLStats {
  eventsProcessed: number;
  leadsQualified: number;
  leadsSpam: number;
  contactsTracked: number;
  appointmentsProcessed: number;
  jobsProcessed: number;
  errors: number;
  duration: number;
}

export interface ProcessEventResult {
  success: boolean;
  eventId: string;
  eventType: string;
  error?: string;
}

export interface QualificationResult {
  leadId: string;
  isQualified: boolean;
  isSpam: boolean;
  spamScore: number;
  spamReason?: string;
  geoValidated: boolean;
  serviceValidated: boolean;
  leadScore: number;
  leadPriority: 'low' | 'medium' | 'high' | 'urgent';
}

export interface AttributionResult {
  leadId: string;
  channelKey: number | null;
  channelName: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
}

/**
 * ETL Service Class
 */
class ETLService {
  private db: typeof pool;

  constructor() {
    this.db = pool;
  }

  /**
   * Process unprocessed events from analytics_event_stream
   * Extracts data into OLTP tables and marks events as processed
   */
  async processEvents(batchSize: number = 100): Promise<ProcessEventResult[]> {
    const client = await this.db.connect();
    const results: ProcessEventResult[] = [];

    try {
      await client.query('BEGIN');

      // Fetch unprocessed events
      const query = `
        SELECT id, event_id, event_type, event_timestamp, lead_id, provider_id, account_id, event_data
        FROM analytics_event_stream
        WHERE processed = false
        ORDER BY event_timestamp ASC
        LIMIT $1
        FOR UPDATE SKIP LOCKED
      `;

      const { rows: events } = await client.query(query, [batchSize]);

      logger.info(`Processing ${events.length} unprocessed events`, { batchSize });

      for (const event of events) {
        try {
          await this.processEvent(client, event);

          // Mark event as processed
          await client.query(
            `UPDATE analytics_event_stream
             SET processed = true, processed_at = NOW()
             WHERE id = $1`,
            [event.id]
          );

          results.push({
            success: true,
            eventId: event.event_id,
            eventType: event.event_type,
          });
        } catch (error) {
          // Log error but continue processing other events
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          logger.error(`Failed to process event ${event.event_id}`, {
            eventId: event.event_id,
            eventType: event.event_type,
            error: errorMessage,
          });

          // Mark event with error
          await client.query(
            `UPDATE analytics_event_stream
             SET processing_error = $1
             WHERE id = $2`,
            [errorMessage, event.id]
          );

          results.push({
            success: false,
            eventId: event.event_id,
            eventType: event.event_type,
            error: errorMessage,
          });
        }
      }

      await client.query('COMMIT');
      logger.info('Event processing completed', {
        total: events.length,
        successful: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
      });

      return results;
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Event processing batch failed', { error });
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Process a single event and update OLTP tables
   */
  private async processEvent(client: PoolClient, event: any): Promise<void> {
    const { event_type, lead_id, provider_id, event_data, event_timestamp } = event;

    switch (event_type) {
      case 'lead_submitted':
        await this.processLeadSubmitted(client, lead_id, provider_id, event_data, event_timestamp);
        break;
      case 'lead_qualified':
        await this.processLeadQualified(client, lead_id, event_data, event_timestamp);
        break;
      case 'contact_attempt':
        await this.processContactAttempt(client, lead_id, provider_id, event_data, event_timestamp);
        break;
      case 'appointment_booked':
        await this.processAppointmentBooked(client, lead_id, provider_id, event_data, event_timestamp);
        break;
      case 'job_won':
        await this.processJobWon(client, lead_id, provider_id, event_data, event_timestamp);
        break;
      case 'job_lost':
        await this.processJobLost(client, lead_id, provider_id, event_data, event_timestamp);
        break;
      default:
        logger.warn(`Unknown event type: ${event_type}`, { event });
    }
  }

  /**
   * Process lead_submitted event
   */
  private async processLeadSubmitted(
    client: PoolClient,
    leadId: string,
    providerId: string,
    eventData: any,
    eventTimestamp: Date
  ): Promise<void> {
    // Update lead table with event timestamp
    await client.query(
      `UPDATE lead
       SET submitted_timestamp = $1, event_id = $2
       WHERE id = $3`,
      [eventTimestamp, eventData.event_id || uuidv4(), leadId]
    );

    logger.debug('Processed lead_submitted event', { leadId, eventTimestamp });
  }

  /**
   * Process lead_qualified event
   */
  private async processLeadQualified(
    client: PoolClient,
    leadId: string,
    eventData: any,
    eventTimestamp: Date
  ): Promise<void> {
    // Update lead table
    await client.query(
      `UPDATE lead
       SET qualified_timestamp = $1
       WHERE id = $2`,
      [eventTimestamp, leadId]
    );

    logger.debug('Processed lead_qualified event', { leadId, eventTimestamp });
  }

  /**
   * Process contact_attempt event
   */
  private async processContactAttempt(
    client: PoolClient,
    leadId: string,
    providerId: string,
    eventData: any,
    eventTimestamp: Date
  ): Promise<void> {
    // Get lead submission time for speed-to-lead calculation
    const { rows } = await client.query(
      `SELECT submitted_timestamp, first_contact_timestamp FROM lead WHERE id = $1`,
      [leadId]
    );

    if (rows.length === 0) {
      throw new Error(`Lead not found: ${leadId}`);
    }

    const { submitted_timestamp, first_contact_timestamp } = rows[0];
    const isFirstContact = !first_contact_timestamp;

    // Calculate time since lead submitted (in minutes)
    let timeSinceSubmitMinutes = null;
    if (submitted_timestamp) {
      const submittedDate = new Date(submitted_timestamp);
      const contactDate = new Date(eventTimestamp);
      timeSinceSubmitMinutes = Math.floor((contactDate.getTime() - submittedDate.getTime()) / (1000 * 60));
    }

    // Insert contact attempt
    await client.query(
      `INSERT INTO contact_attempts (
        lead_id, provider_id, contact_method, contact_timestamp, contact_status,
        contact_duration_seconds, is_first_contact, time_since_lead_submitted_minutes,
        lead_responded, response_timestamp, notes, contact_metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        leadId,
        providerId,
        eventData.contact_method || 'phone',
        eventTimestamp,
        eventData.contact_status || 'attempted',
        eventData.contact_duration_seconds || null,
        isFirstContact,
        timeSinceSubmitMinutes,
        eventData.lead_responded || false,
        eventData.response_timestamp || null,
        eventData.notes || null,
        JSON.stringify(eventData.metadata || {}),
      ]
    );

    // Update lead first_contact_timestamp if this is the first contact
    if (isFirstContact) {
      await client.query(
        `UPDATE lead SET first_contact_timestamp = $1 WHERE id = $2`,
        [eventTimestamp, leadId]
      );
    }

    logger.debug('Processed contact_attempt event', { leadId, providerId, isFirstContact });
  }

  /**
   * Process appointment_booked event
   */
  private async processAppointmentBooked(
    client: PoolClient,
    leadId: string,
    providerId: string,
    eventData: any,
    eventTimestamp: Date
  ): Promise<void> {
    // Update appointment table
    if (eventData.appointment_id) {
      await client.query(
        `UPDATE appointment
         SET booked_timestamp = $1, event_id = $2
         WHERE id = $3`,
        [eventTimestamp, eventData.event_id || uuidv4(), eventData.appointment_id]
      );
    }

    logger.debug('Processed appointment_booked event', { leadId, providerId, eventTimestamp });
  }

  /**
   * Process job_won event
   */
  private async processJobWon(
    client: PoolClient,
    leadId: string,
    providerId: string,
    eventData: any,
    eventTimestamp: Date
  ): Promise<void> {
    // Upsert job record
    await client.query(
      `INSERT INTO jobs (
        lead_id, provider_id, job_status, job_type, actual_value, won_at, job_metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (lead_id)
      DO UPDATE SET
        job_status = $3,
        actual_value = $5,
        won_at = $6,
        job_metadata = $7,
        updated_at = NOW()`,
      [
        leadId,
        providerId,
        'won',
        eventData.job_type || 'standard',
        eventData.actual_value || null,
        eventTimestamp,
        JSON.stringify(eventData.metadata || {}),
      ]
    );

    logger.debug('Processed job_won event', { leadId, providerId, eventTimestamp });
  }

  /**
   * Process job_lost event
   */
  private async processJobLost(
    client: PoolClient,
    leadId: string,
    providerId: string,
    eventData: any,
    eventTimestamp: Date
  ): Promise<void> {
    // Upsert job record
    await client.query(
      `INSERT INTO jobs (
        lead_id, provider_id, job_status, job_type, lost_at, lost_reason, lost_reason_category, job_metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (lead_id)
      DO UPDATE SET
        job_status = $3,
        lost_at = $5,
        lost_reason = $6,
        lost_reason_category = $7,
        job_metadata = $8,
        updated_at = NOW()`,
      [
        leadId,
        providerId,
        'lost',
        eventData.job_type || 'standard',
        eventTimestamp,
        eventData.lost_reason || null,
        eventData.lost_reason_category || 'other',
        JSON.stringify(eventData.metadata || {}),
      ]
    );

    logger.debug('Processed job_lost event', { leadId, providerId, eventTimestamp });
  }

  /**
   * Qualify leads using business rules
   * - Geo/service validation
   * - Spam detection (missing fields, profanity, disposable emails, duplicates)
   */
  async qualifyLeads(batchSize: number = 100): Promise<QualificationResult[]> {
    const client = await this.db.connect();
    const results: QualificationResult[] = [];

    try {
      await client.query('BEGIN');

      // Fetch leads without qualification records
      const query = `
        SELECT l.id, l.user_name, l.user_email, l.user_phone, l.category, l.zip, l.project_summary
        FROM lead l
        LEFT JOIN lead_qualification lq ON l.id = lq.lead_id
        WHERE lq.id IS NULL
        LIMIT $1
      `;

      const { rows: leads } = await client.query(query, [batchSize]);

      logger.info(`Qualifying ${leads.length} leads`, { batchSize });

      for (const lead of leads) {
        const qualResult = await this.qualifyLead(client, lead);
        results.push(qualResult);
      }

      await client.query('COMMIT');
      logger.info('Lead qualification completed', {
        total: leads.length,
        qualified: results.filter(r => r.isQualified).length,
        spam: results.filter(r => r.isSpam).length,
      });

      return results;
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Lead qualification batch failed', { error });
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Qualify a single lead
   */
  private async qualifyLead(client: PoolClient, lead: any): Promise<QualificationResult> {
    const { id, user_name, user_email, user_phone, category, zip, project_summary } = lead;

    // Spam detection
    const spamCheck = this.detectSpam(lead);

    // Geo validation - check if ZIP is valid
    const geoValidated = await this.validateGeo(client, zip);

    // Service validation - check if category is serviced
    const serviceValidated = await this.validateService(client, category);

    // Calculate lead score (0-100)
    const leadScore = this.calculateLeadScore(lead, geoValidated, serviceValidated, spamCheck.spamScore);

    // Determine priority
    const leadPriority = this.determinePriority(leadScore, category);

    // Overall qualification
    const isQualified = !spamCheck.isSpam && geoValidated && serviceValidated && leadScore >= 30;

    // Insert qualification record
    await client.query(
      `INSERT INTO lead_qualification (
        lead_id, is_qualified, is_spam, spam_score, spam_reason,
        geo_validated, service_validated, lead_score, lead_priority,
        qualification_timestamp
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
      [
        id,
        isQualified,
        spamCheck.isSpam,
        spamCheck.spamScore,
        spamCheck.spamReason,
        geoValidated,
        serviceValidated,
        leadScore,
        leadPriority,
      ]
    );

    logger.debug('Qualified lead', {
      leadId: id,
      isQualified,
      isSpam: spamCheck.isSpam,
      leadScore,
      priority: leadPriority,
    });

    return {
      leadId: id,
      isQualified,
      isSpam: spamCheck.isSpam,
      spamScore: spamCheck.spamScore,
      spamReason: spamCheck.spamReason,
      geoValidated,
      serviceValidated,
      leadScore,
      leadPriority,
    };
  }

  /**
   * Detect spam using multiple heuristics
   */
  private detectSpam(lead: any): { isSpam: boolean; spamScore: number; spamReason?: string } {
    let spamScore = 0;
    const reasons: string[] = [];

    // Check for missing required fields
    if (!lead.user_name || lead.user_name.trim().length < 2) {
      spamScore += 0.3;
      reasons.push('Missing or invalid name');
    }

    if (!lead.user_email || !this.isValidEmail(lead.user_email)) {
      spamScore += 0.2;
      reasons.push('Invalid email');
    }

    if (!lead.user_phone || lead.user_phone.length < 10) {
      spamScore += 0.2;
      reasons.push('Invalid phone');
    }

    // Check for disposable email domains
    if (lead.user_email && this.isDisposableEmail(lead.user_email)) {
      spamScore += 0.5;
      reasons.push('Disposable email domain');
    }

    // Check for profanity in project summary
    if (lead.project_summary && this.containsProfanity(lead.project_summary)) {
      spamScore += 0.4;
      reasons.push('Inappropriate content');
    }

    // Check for suspiciously short project summary
    if (!lead.project_summary || lead.project_summary.trim().length < 10) {
      spamScore += 0.1;
      reasons.push('Insufficient project details');
    }

    // Check for repeated characters (e.g., "aaaaaaa")
    if (lead.user_name && /(.)\1{4,}/.test(lead.user_name)) {
      spamScore += 0.3;
      reasons.push('Suspicious name pattern');
    }

    // Cap spam score at 1.0
    spamScore = Math.min(spamScore, 1.0);

    const isSpam = spamScore >= 0.6; // Threshold for marking as spam

    return {
      isSpam,
      spamScore: parseFloat(spamScore.toFixed(2)),
      spamReason: reasons.length > 0 ? reasons.join('; ') : undefined,
    };
  }

  /**
   * Validate email format
   */
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Check if email is from a disposable email service
   */
  private isDisposableEmail(email: string): boolean {
    const disposableDomains = [
      'tempmail.com', 'guerrillamail.com', '10minutemail.com',
      'mailinator.com', 'throwaway.email', 'temp-mail.org'
    ];
    const domain = email.split('@')[1]?.toLowerCase();
    return disposableDomains.includes(domain);
  }

  /**
   * Check for profanity (basic implementation)
   */
  private containsProfanity(text: string): boolean {
    const profanityList = ['spam', 'test', 'fuck', 'shit', 'damn']; // Simplified list
    const lowerText = text.toLowerCase();
    return profanityList.some(word => lowerText.includes(word));
  }

  /**
   * Validate geography - check if ZIP is in a serviced area
   */
  private async validateGeo(client: PoolClient, zip: string): Promise<boolean> {
    const { rows } = await client.query(
      `SELECT COUNT(*) as count FROM dim_geo WHERE zip_code = $1`,
      [zip]
    );
    return parseInt(rows[0].count) > 0;
  }

  /**
   * Validate service - check if category is supported
   */
  private async validateService(client: PoolClient, category: string): Promise<boolean> {
    const { rows } = await client.query(
      `SELECT COUNT(*) as count FROM dim_service WHERE service_category = $1`,
      [category]
    );
    return parseInt(rows[0].count) > 0;
  }

  /**
   * Calculate lead score (0-100)
   */
  private calculateLeadScore(lead: any, geoValidated: boolean, serviceValidated: boolean, spamScore: number): number {
    let score = 50; // Base score

    // Positive factors
    if (geoValidated) score += 15;
    if (serviceValidated) score += 15;
    if (lead.user_name && lead.user_name.length > 3) score += 5;
    if (lead.user_email && this.isValidEmail(lead.user_email)) score += 5;
    if (lead.user_phone && lead.user_phone.length >= 10) score += 5;
    if (lead.project_summary && lead.project_summary.length > 50) score += 10;

    // Negative factors (spam)
    score -= (spamScore * 50); // Max -50 for high spam score

    return Math.max(0, Math.min(100, Math.round(score)));
  }

  /**
   * Determine lead priority based on score and category
   */
  private determinePriority(score: number, category: string): 'low' | 'medium' | 'high' | 'urgent' {
    // Emergency categories get boosted priority
    const emergencyCategories = ['emergency', 'urgent'];
    const isEmergency = emergencyCategories.some(cat => category.toLowerCase().includes(cat));

    if (isEmergency && score >= 70) return 'urgent';
    if (score >= 80) return 'high';
    if (score >= 60) return 'medium';
    return 'low';
  }

  /**
   * Resolve lead attribution using last-touch model
   * Extract channel and campaign from event payload or lead metadata
   */
  async attributeLeads(batchSize: number = 100): Promise<AttributionResult[]> {
    const client = await this.db.connect();
    const results: AttributionResult[] = [];

    try {
      await client.query('BEGIN');

      // Fetch leads with qualification but without attribution in lead_qualification
      const query = `
        SELECT lq.lead_id, lq.utm_source, lq.utm_medium, lq.utm_campaign, lq.utm_term, lq.utm_content, lq.referrer
        FROM lead_qualification lq
        WHERE lq.utm_source IS NULL
        LIMIT $1
      `;

      const { rows: leads } = await client.query(query, [batchSize]);

      logger.info(`Attributing ${leads.length} leads`, { batchSize });

      for (const lead of leads) {
        // For now, set default attribution (can be enhanced with actual UTM tracking)
        const attribution = await this.attributeLead(client, lead);
        results.push(attribution);
      }

      await client.query('COMMIT');
      logger.info('Lead attribution completed', { total: leads.length });

      return results;
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Lead attribution batch failed', { error });
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Attribute a single lead (last-touch attribution)
   */
  private async attributeLead(client: PoolClient, lead: any): Promise<AttributionResult> {
    const { lead_id } = lead;

    // Default attribution: direct/organic (can be enhanced with actual tracking)
    const channelName = 'direct';
    const utmSource = 'direct';
    const utmMedium = 'none';
    const utmCampaign = null;

    // Find or create channel dimension
    const channelResult = await client.query(
      `SELECT channel_key FROM dim_channel
       WHERE channel_name = $1 AND utm_source = $2 AND utm_medium = $3
       LIMIT 1`,
      [channelName, utmSource, utmMedium]
    );

    let channelKey = null;
    if (channelResult.rows.length > 0) {
      channelKey = channelResult.rows[0].channel_key;
    } else {
      // Create channel if it doesn't exist
      const insertResult = await client.query(
        `INSERT INTO dim_channel (channel_name, channel_type, utm_source, utm_medium)
         VALUES ($1, $2, $3, $4)
         RETURNING channel_key`,
        [channelName, 'direct', utmSource, utmMedium]
      );
      channelKey = insertResult.rows[0].channel_key;
    }

    // Update lead_qualification with attribution
    await client.query(
      `UPDATE lead_qualification
       SET utm_source = $1, utm_medium = $2, utm_campaign = $3
       WHERE lead_id = $4`,
      [utmSource, utmMedium, utmCampaign, lead_id]
    );

    logger.debug('Attributed lead', { leadId: lead_id, channelKey, channelName });

    return {
      leadId: lead_id,
      channelKey,
      channelName,
      utmSource,
      utmMedium,
      utmCampaign,
    };
  }

  /**
   * Aggregate metrics into fact tables (daily rollups)
   */
  async aggregateMetrics(targetDate?: Date): Promise<void> {
    const aggregationDate = targetDate || new Date();
    const dateKey = this.getDateKey(aggregationDate);

    logger.info('Starting metrics aggregation', { date: aggregationDate, dateKey });

    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      // Aggregate leads
      await this.aggregateLeadsDaily(client, dateKey, aggregationDate);

      // Aggregate contacts
      await this.aggregateContactsDaily(client, dateKey, aggregationDate);

      // Aggregate appointments
      await this.aggregateAppointmentsDaily(client, dateKey, aggregationDate);

      // Aggregate jobs
      await this.aggregateJobsDaily(client, dateKey, aggregationDate);

      // Aggregate attribution
      await this.aggregateAttributionDaily(client, dateKey, aggregationDate);

      await client.query('COMMIT');
      logger.info('Metrics aggregation completed successfully', { date: aggregationDate });
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Metrics aggregation failed', { error, date: aggregationDate });
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Aggregate daily lead metrics into f_leads_daily
   */
  private async aggregateLeadsDaily(client: PoolClient, dateKey: number, date: Date): Promise<void> {
    const query = `
      INSERT INTO f_leads_daily (date_key, account_key, geo_key, service_key, channel_key,
        leads_submitted, leads_qualified, leads_spam, leads_unqualified,
        avg_lead_score, high_priority_leads, aggregated_at)
      SELECT
        $1 as date_key,
        da.account_key,
        dg.geo_key,
        ds.service_key,
        dc.channel_key,
        COUNT(l.id) as leads_submitted,
        COUNT(CASE WHEN lq.is_qualified = true THEN 1 END) as leads_qualified,
        COUNT(CASE WHEN lq.is_spam = true THEN 1 END) as leads_spam,
        COUNT(CASE WHEN lq.is_qualified = false THEN 1 END) as leads_unqualified,
        AVG(lq.lead_score) as avg_lead_score,
        COUNT(CASE WHEN lq.lead_priority IN ('high', 'urgent') THEN 1 END) as high_priority_leads,
        NOW() as aggregated_at
      FROM lead l
      LEFT JOIN lead_qualification lq ON l.id = lq.lead_id
      LEFT JOIN dim_account da ON l.selected_provider = da.account_id
      LEFT JOIN dim_geo dg ON l.zip = dg.zip_code
      LEFT JOIN dim_service ds ON l.category = ds.service_category
      LEFT JOIN dim_channel dc ON lq.utm_source = dc.utm_source
      WHERE DATE(l.submitted_timestamp) = DATE($2)
      GROUP BY da.account_key, dg.geo_key, ds.service_key, dc.channel_key
      ON CONFLICT (date_key, account_key, geo_key, service_key, channel_key)
      DO UPDATE SET
        leads_submitted = EXCLUDED.leads_submitted,
        leads_qualified = EXCLUDED.leads_qualified,
        leads_spam = EXCLUDED.leads_spam,
        leads_unqualified = EXCLUDED.leads_unqualified,
        avg_lead_score = EXCLUDED.avg_lead_score,
        high_priority_leads = EXCLUDED.high_priority_leads,
        aggregated_at = NOW()
    `;

    await client.query(query, [dateKey, date]);
    logger.debug('Aggregated daily lead metrics', { dateKey, date });
  }

  /**
   * Aggregate daily contact metrics into f_contact_daily
   */
  private async aggregateContactsDaily(client: PoolClient, dateKey: number, date: Date): Promise<void> {
    const query = `
      INSERT INTO f_contact_daily (date_key, account_key, geo_key, service_key,
        total_contact_attempts, first_contact_attempts, contacts_connected,
        contacts_voicemail, contacts_no_answer, speed_to_lead_p50, speed_to_lead_p90,
        speed_to_lead_avg, speed_to_lead_min, speed_to_lead_max,
        leads_responded, response_rate, aggregated_at)
      SELECT
        $1 as date_key,
        da.account_key,
        dg.geo_key,
        ds.service_key,
        COUNT(ca.id) as total_contact_attempts,
        COUNT(CASE WHEN ca.is_first_contact = true THEN 1 END) as first_contact_attempts,
        COUNT(CASE WHEN ca.contact_status = 'connected' THEN 1 END) as contacts_connected,
        COUNT(CASE WHEN ca.contact_status = 'voicemail' THEN 1 END) as contacts_voicemail,
        COUNT(CASE WHEN ca.contact_status = 'no_answer' THEN 1 END) as contacts_no_answer,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY ca.time_since_lead_submitted_minutes) as speed_to_lead_p50,
        PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY ca.time_since_lead_submitted_minutes) as speed_to_lead_p90,
        AVG(ca.time_since_lead_submitted_minutes) as speed_to_lead_avg,
        MIN(ca.time_since_lead_submitted_minutes) as speed_to_lead_min,
        MAX(ca.time_since_lead_submitted_minutes) as speed_to_lead_max,
        COUNT(CASE WHEN ca.lead_responded = true THEN 1 END) as leads_responded,
        CASE
          WHEN COUNT(ca.id) > 0 THEN (COUNT(CASE WHEN ca.lead_responded = true THEN 1 END)::DECIMAL / COUNT(ca.id)) * 100
          ELSE 0
        END as response_rate,
        NOW() as aggregated_at
      FROM contact_attempts ca
      JOIN lead l ON ca.lead_id = l.id
      LEFT JOIN dim_account da ON ca.provider_id = da.account_id
      LEFT JOIN dim_geo dg ON l.zip = dg.zip_code
      LEFT JOIN dim_service ds ON l.category = ds.service_category
      WHERE DATE(ca.contact_timestamp) = DATE($2)
      GROUP BY da.account_key, dg.geo_key, ds.service_key
      ON CONFLICT (date_key, account_key, geo_key, service_key)
      DO UPDATE SET
        total_contact_attempts = EXCLUDED.total_contact_attempts,
        first_contact_attempts = EXCLUDED.first_contact_attempts,
        contacts_connected = EXCLUDED.contacts_connected,
        contacts_voicemail = EXCLUDED.contacts_voicemail,
        contacts_no_answer = EXCLUDED.contacts_no_answer,
        speed_to_lead_p50 = EXCLUDED.speed_to_lead_p50,
        speed_to_lead_p90 = EXCLUDED.speed_to_lead_p90,
        speed_to_lead_avg = EXCLUDED.speed_to_lead_avg,
        speed_to_lead_min = EXCLUDED.speed_to_lead_min,
        speed_to_lead_max = EXCLUDED.speed_to_lead_max,
        leads_responded = EXCLUDED.leads_responded,
        response_rate = EXCLUDED.response_rate,
        aggregated_at = NOW()
    `;

    await client.query(query, [dateKey, date]);
    logger.debug('Aggregated daily contact metrics', { dateKey, date });
  }

  /**
   * Aggregate daily appointment metrics into f_appointments_daily
   */
  private async aggregateAppointmentsDaily(client: PoolClient, dateKey: number, date: Date): Promise<void> {
    const query = `
      INSERT INTO f_appointments_daily (date_key, account_key, geo_key, service_key,
        appointments_booked, appointments_confirmed, appointments_completed,
        appointments_cancelled, appointments_no_show, aggregated_at)
      SELECT
        $1 as date_key,
        da.account_key,
        dg.geo_key,
        ds.service_key,
        COUNT(a.id) as appointments_booked,
        COUNT(CASE WHEN a.status = 'Confirmed' THEN 1 END) as appointments_confirmed,
        COUNT(CASE WHEN a.status = 'Completed' THEN 1 END) as appointments_completed,
        COUNT(CASE WHEN a.status = 'Cancelled' THEN 1 END) as appointments_cancelled,
        COUNT(CASE WHEN a.no_show = true THEN 1 END) as appointments_no_show,
        NOW() as aggregated_at
      FROM appointment a
      JOIN lead l ON a.lead_id = l.id
      LEFT JOIN dim_account da ON a.provider_id = da.account_id
      LEFT JOIN dim_geo dg ON l.zip = dg.zip_code
      LEFT JOIN dim_service ds ON l.category = ds.service_category
      WHERE DATE(a.booked_timestamp) = DATE($2)
      GROUP BY da.account_key, dg.geo_key, ds.service_key
      ON CONFLICT (date_key, account_key, geo_key, service_key)
      DO UPDATE SET
        appointments_booked = EXCLUDED.appointments_booked,
        appointments_confirmed = EXCLUDED.appointments_confirmed,
        appointments_completed = EXCLUDED.appointments_completed,
        appointments_cancelled = EXCLUDED.appointments_cancelled,
        appointments_no_show = EXCLUDED.appointments_no_show,
        aggregated_at = NOW()
    `;

    await client.query(query, [dateKey, date]);
    logger.debug('Aggregated daily appointment metrics', { dateKey, date });
  }

  /**
   * Aggregate daily job metrics into f_jobs_daily
   */
  private async aggregateJobsDaily(client: PoolClient, dateKey: number, date: Date): Promise<void> {
    const query = `
      INSERT INTO f_jobs_daily (date_key, account_key, geo_key, service_key,
        jobs_scheduled, jobs_completed, jobs_won, jobs_lost,
        total_estimated_value, total_actual_value, total_revenue,
        win_rate, avg_job_value,
        lost_price, lost_timing, lost_competitor, lost_no_response, lost_unqualified, lost_other,
        aggregated_at)
      SELECT
        $1 as date_key,
        da.account_key,
        dg.geo_key,
        ds.service_key,
        COUNT(CASE WHEN j.job_status = 'scheduled' THEN 1 END) as jobs_scheduled,
        COUNT(CASE WHEN j.job_status = 'completed' THEN 1 END) as jobs_completed,
        COUNT(CASE WHEN j.job_status = 'won' THEN 1 END) as jobs_won,
        COUNT(CASE WHEN j.job_status = 'lost' THEN 1 END) as jobs_lost,
        SUM(j.estimated_value) as total_estimated_value,
        SUM(j.actual_value) as total_actual_value,
        SUM(CASE WHEN j.job_status = 'won' THEN j.actual_value ELSE 0 END) as total_revenue,
        CASE
          WHEN COUNT(CASE WHEN j.job_status IN ('won', 'lost') THEN 1 END) > 0 THEN
            (COUNT(CASE WHEN j.job_status = 'won' THEN 1 END)::DECIMAL /
             COUNT(CASE WHEN j.job_status IN ('won', 'lost') THEN 1 END)) * 100
          ELSE 0
        END as win_rate,
        AVG(CASE WHEN j.job_status = 'won' THEN j.actual_value END) as avg_job_value,
        COUNT(CASE WHEN j.lost_reason_category = 'price' THEN 1 END) as lost_price,
        COUNT(CASE WHEN j.lost_reason_category = 'timing' THEN 1 END) as lost_timing,
        COUNT(CASE WHEN j.lost_reason_category = 'competitor' THEN 1 END) as lost_competitor,
        COUNT(CASE WHEN j.lost_reason_category = 'no_response' THEN 1 END) as lost_no_response,
        COUNT(CASE WHEN j.lost_reason_category = 'unqualified' THEN 1 END) as lost_unqualified,
        COUNT(CASE WHEN j.lost_reason_category = 'other' THEN 1 END) as lost_other,
        NOW() as aggregated_at
      FROM jobs j
      JOIN lead l ON j.lead_id = l.id
      LEFT JOIN dim_account da ON j.provider_id = da.account_id
      LEFT JOIN dim_geo dg ON l.zip = dg.zip_code
      LEFT JOIN dim_service ds ON l.category = ds.service_category
      WHERE DATE(COALESCE(j.won_at, j.lost_at, j.scheduled_at, j.created_at)) = DATE($2)
      GROUP BY da.account_key, dg.geo_key, ds.service_key
      ON CONFLICT (date_key, account_key, geo_key, service_key)
      DO UPDATE SET
        jobs_scheduled = EXCLUDED.jobs_scheduled,
        jobs_completed = EXCLUDED.jobs_completed,
        jobs_won = EXCLUDED.jobs_won,
        jobs_lost = EXCLUDED.jobs_lost,
        total_estimated_value = EXCLUDED.total_estimated_value,
        total_actual_value = EXCLUDED.total_actual_value,
        total_revenue = EXCLUDED.total_revenue,
        win_rate = EXCLUDED.win_rate,
        avg_job_value = EXCLUDED.avg_job_value,
        lost_price = EXCLUDED.lost_price,
        lost_timing = EXCLUDED.lost_timing,
        lost_competitor = EXCLUDED.lost_competitor,
        lost_no_response = EXCLUDED.lost_no_response,
        lost_unqualified = EXCLUDED.lost_unqualified,
        lost_other = EXCLUDED.lost_other,
        aggregated_at = NOW()
    `;

    await client.query(query, [dateKey, date]);
    logger.debug('Aggregated daily job metrics', { dateKey, date });
  }

  /**
   * Aggregate attribution metrics into f_attribution
   */
  private async aggregateAttributionDaily(client: PoolClient, dateKey: number, date: Date): Promise<void> {
    const query = `
      INSERT INTO f_attribution (date_key, account_key, channel_key, geo_key, service_key,
        attributed_leads, attributed_qualified_leads, attributed_appointments, attributed_jobs_won,
        attributed_revenue, attributed_cost, cpql, cpbj, roas, roi, aggregated_at)
      SELECT
        $1 as date_key,
        da.account_key,
        dc.channel_key,
        dg.geo_key,
        ds.service_key,
        COUNT(DISTINCT l.id) as attributed_leads,
        COUNT(DISTINCT CASE WHEN lq.is_qualified = true THEN l.id END) as attributed_qualified_leads,
        COUNT(DISTINCT a.id) as attributed_appointments,
        COUNT(DISTINCT CASE WHEN j.job_status = 'won' THEN j.id END) as attributed_jobs_won,
        SUM(CASE WHEN j.job_status = 'won' THEN j.actual_value ELSE 0 END) as attributed_revenue,
        COALESCE(SUM(cl.cost_amount), 0) as attributed_cost,
        CASE
          WHEN COUNT(DISTINCT CASE WHEN lq.is_qualified = true THEN l.id END) > 0 THEN
            COALESCE(SUM(cl.cost_amount), 0) / COUNT(DISTINCT CASE WHEN lq.is_qualified = true THEN l.id END)
          ELSE 0
        END as cpql,
        CASE
          WHEN COUNT(DISTINCT CASE WHEN j.job_status = 'won' THEN j.id END) > 0 THEN
            COALESCE(SUM(cl.cost_amount), 0) / COUNT(DISTINCT CASE WHEN j.job_status = 'won' THEN j.id END)
          ELSE 0
        END as cpbj,
        CASE
          WHEN COALESCE(SUM(cl.cost_amount), 0) > 0 THEN
            (SUM(CASE WHEN j.job_status = 'won' THEN j.actual_value ELSE 0 END) / SUM(cl.cost_amount)) * 100
          ELSE 0
        END as roas,
        CASE
          WHEN COALESCE(SUM(cl.cost_amount), 0) > 0 THEN
            ((SUM(CASE WHEN j.job_status = 'won' THEN j.actual_value ELSE 0 END) - SUM(cl.cost_amount)) / SUM(cl.cost_amount)) * 100
          ELSE 0
        END as roi,
        NOW() as aggregated_at
      FROM lead l
      LEFT JOIN lead_qualification lq ON l.id = lq.lead_id
      LEFT JOIN dim_account da ON l.selected_provider = da.account_id
      LEFT JOIN dim_channel dc ON lq.utm_source = dc.utm_source
      LEFT JOIN dim_geo dg ON l.zip = dg.zip_code
      LEFT JOIN dim_service ds ON l.category = ds.service_category
      LEFT JOIN appointment a ON l.id = a.lead_id
      LEFT JOIN jobs j ON l.id = j.lead_id
      LEFT JOIN cost_ledger cl ON cl.channel = dc.channel_name AND DATE(cl.cost_date) = DATE($2)
      WHERE DATE(l.submitted_timestamp) = DATE($2)
      GROUP BY da.account_key, dc.channel_key, dg.geo_key, ds.service_key
      ON CONFLICT (date_key, account_key, channel_key, geo_key, service_key)
      DO UPDATE SET
        attributed_leads = EXCLUDED.attributed_leads,
        attributed_qualified_leads = EXCLUDED.attributed_qualified_leads,
        attributed_appointments = EXCLUDED.attributed_appointments,
        attributed_jobs_won = EXCLUDED.attributed_jobs_won,
        attributed_revenue = EXCLUDED.attributed_revenue,
        attributed_cost = EXCLUDED.attributed_cost,
        cpql = EXCLUDED.cpql,
        cpbj = EXCLUDED.cpbj,
        roas = EXCLUDED.roas,
        roi = EXCLUDED.roi,
        aggregated_at = NOW()
    `;

    await client.query(query, [dateKey, date]);
    logger.debug('Aggregated attribution metrics', { dateKey, date });
  }

  /**
   * Refresh materialized views
   */
  async refreshMaterializedViews(): Promise<void> {
    logger.info('Refreshing materialized views');

    const client = await this.db.connect();

    try {
      // Refresh funnel view
      await client.query('REFRESH MATERIALIZED VIEW CONCURRENTLY mv_funnel_by_day_account');
      logger.info('Refreshed mv_funnel_by_day_account');

      // Refresh unit economics view
      await client.query('REFRESH MATERIALIZED VIEW CONCURRENTLY mv_unit_economics_by_source');
      logger.info('Refreshed mv_unit_economics_by_source');

      // Refresh speed to lead view
      await client.query('REFRESH MATERIALIZED VIEW CONCURRENTLY mv_speed_to_lead_distribution');
      logger.info('Refreshed mv_speed_to_lead_distribution');

      logger.info('All materialized views refreshed successfully');
    } catch (error) {
      logger.error('Failed to refresh materialized views', { error });
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get date key (YYYYMMDD format)
   */
  private getDateKey(date: Date): number {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return parseInt(`${year}${month}${day}`);
  }

  /**
   * Run full ETL pipeline
   */
  async runFullETL(targetDate?: Date): Promise<ETLStats> {
    const startTime = Date.now();
    logger.info('Starting full ETL pipeline');

    const stats: ETLStats = {
      eventsProcessed: 0,
      leadsQualified: 0,
      leadsSpam: 0,
      contactsTracked: 0,
      appointmentsProcessed: 0,
      jobsProcessed: 0,
      errors: 0,
      duration: 0,
    };

    try {
      // Step 1: Process events
      logger.info('Step 1: Processing events');
      const eventResults = await this.processEvents(1000);
      stats.eventsProcessed = eventResults.filter(r => r.success).length;
      stats.errors += eventResults.filter(r => !r.success).length;

      // Step 2: Qualify leads
      logger.info('Step 2: Qualifying leads');
      const qualificationResults = await this.qualifyLeads(500);
      stats.leadsQualified = qualificationResults.filter(r => r.isQualified).length;
      stats.leadsSpam = qualificationResults.filter(r => r.isSpam).length;

      // Step 3: Attribute leads
      logger.info('Step 3: Attributing leads');
      await this.attributeLeads(500);

      // Step 4: Aggregate metrics
      logger.info('Step 4: Aggregating metrics');
      await this.aggregateMetrics(targetDate);

      // Step 5: Refresh materialized views
      logger.info('Step 5: Refreshing materialized views');
      await this.refreshMaterializedViews();

      stats.duration = Date.now() - startTime;
      logger.info('ETL pipeline completed successfully', { stats });

      return stats;
    } catch (error) {
      stats.duration = Date.now() - startTime;
      logger.error('ETL pipeline failed', { error, stats });
      throw error;
    }
  }
}

export default new ETLService();
