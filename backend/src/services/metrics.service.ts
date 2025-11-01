import { Pool } from 'pg';
import pool from '../config/database';
import logger from '../utils/logger';
import eventsService, { EventType } from './events.service';

/**
 * Interface for precision/recall metrics
 */
export interface DiscoveryMetrics {
  precision: number;
  recall: number;
  totalRetrieved: number;
  totalRelevant: number;
  totalAvailable: number;
}

/**
 * Interface for CTR (Click-Through Rate) metrics
 */
export interface CTRMetrics {
  impressions: number;
  clicks: number;
  ctr: number; // Percentage
}

/**
 * Interface for booking success metrics
 */
export interface BookingSuccessMetrics {
  slotsSelected: number;
  bookingsCreated: number;
  successRate: number; // Percentage
}

/**
 * Interface for provider performance metrics
 */
export interface ProviderPerformanceMetrics {
  impressions: number;
  clicks: number;
  bookings: number;
  completed: number;
  cancelled: number;
  revenue: number;
  avgResponseTimeMin: number;
  emergencyResponseTimeMin: number;
  standardResponseTimeMin: number;
  disputeCount: number;
  ctr: number;
  conversionRate: number;
}

/**
 * Interface for revenue analytics
 */
export interface RevenueMetrics {
  totalRevenue: number;
  averagePerLead: number;
  totalLeads: number;
  paidLeads: number;
}

/**
 * Service for calculating analytics metrics
 */
class MetricsService {
  private db: typeof pool;

  constructor() {
    this.db = pool;
  }

  /**
   * Calculate discovery precision and recall
   * Precision = (Relevant Retrieved) / (Total Retrieved)
   * Recall = (Relevant Retrieved) / (Total Relevant in Universe)
   */
  async calculateDiscoveryMetrics(
    searchSessionId: string,
    category: string,
    zip: string
  ): Promise<DiscoveryMetrics> {
    try {
      // Get impression events for this session
      const impressionEvents = await eventsService.getEventsByType(
        EventType.PROVIDER_IMPRESSION,
        new Date(Date.now() - 3600000), // Last hour
        new Date()
      );

      const sessionImpressions = impressionEvents.filter(
        (e) => e.session_id === searchSessionId
      );

      // Get click events for this session (indicates relevance)
      const clickEvents = await eventsService.getEventsByType(
        EventType.CARD_CLICK,
        new Date(Date.now() - 3600000),
        new Date()
      );

      const sessionClicks = clickEvents.filter(
        (e) => e.session_id === searchSessionId
      );

      // Count total available providers in the territory
      const availableQuery = `
        SELECT COUNT(DISTINCT po.id) as total
        FROM provider_org po
        INNER JOIN territory t ON po.id = ANY(t.active_provider_ids)
        WHERE t.category = $1
          AND $2 = ANY(t.zips)
          AND po.google_data->>'rating' IS NOT NULL
          AND CAST(po.google_data->>'rating' AS DECIMAL) >= 4.0
      `;

      const availableResult = await this.db.query(availableQuery, [category, zip]);
      const totalAvailable = parseInt(availableResult.rows[0]?.total || '0', 10);

      const totalRetrieved = sessionImpressions.length;
      const totalRelevant = sessionClicks.length;

      const precision = totalRetrieved > 0 ? (totalRelevant / totalRetrieved) * 100 : 0;
      const recall = totalAvailable > 0 ? (totalRelevant / totalAvailable) * 100 : 0;

      // Store discovery metrics
      await this.storeDiscoveryMetrics(
        searchSessionId,
        category,
        zip,
        totalRetrieved,
        totalRelevant,
        totalAvailable,
        precision,
        recall
      );

      return {
        precision: parseFloat(precision.toFixed(2)),
        recall: parseFloat(recall.toFixed(2)),
        totalRetrieved,
        totalRelevant,
        totalAvailable,
      };
    } catch (error) {
      logger.error('Failed to calculate discovery metrics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        searchSessionId,
      });
      throw error;
    }
  }

  /**
   * Store discovery metrics in database
   */
  private async storeDiscoveryMetrics(
    sessionId: string,
    category: string,
    zip: string,
    totalRetrieved: number,
    totalRelevant: number,
    totalAvailable: number,
    precision: number,
    recall: number
  ): Promise<void> {
    const query = `
      INSERT INTO discovery_metrics (
        search_session_id, category, zip, total_retrieved, total_relevant,
        total_available, precision, recall, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
    `;

    await this.db.query(query, [
      sessionId,
      category,
      zip,
      totalRetrieved,
      totalRelevant,
      totalAvailable,
      precision,
      recall,
    ]);
  }

  /**
   * Calculate Click-Through Rate (CTR) for a provider
   */
  async calculateCTR(
    providerId: string,
    startDate: Date,
    endDate: Date
  ): Promise<CTRMetrics> {
    try {
      const impressionQuery = `
        SELECT COUNT(*) as count
        FROM analytics_events
        WHERE event_type = $1
          AND provider_id = $2
          AND created_at BETWEEN $3 AND $4
      `;

      const clickQuery = `
        SELECT COUNT(*) as count
        FROM analytics_events
        WHERE event_type = $1
          AND provider_id = $2
          AND created_at BETWEEN $3 AND $4
      `;

      const [impressionResult, clickResult] = await Promise.all([
        this.db.query(impressionQuery, [EventType.PROVIDER_IMPRESSION, providerId, startDate, endDate]),
        this.db.query(clickQuery, [EventType.CARD_CLICK, providerId, startDate, endDate]),
      ]);

      const impressions = parseInt(impressionResult.rows[0]?.count || '0', 10);
      const clicks = parseInt(clickResult.rows[0]?.count || '0', 10);
      const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;

      return {
        impressions,
        clicks,
        ctr: parseFloat(ctr.toFixed(2)),
      };
    } catch (error) {
      logger.error('Failed to calculate CTR', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId,
      });
      throw error;
    }
  }

  /**
   * Calculate booking success rate
   */
  async calculateBookingSuccessRate(
    providerId: string,
    startDate: Date,
    endDate: Date
  ): Promise<BookingSuccessMetrics> {
    try {
      const slotsQuery = `
        SELECT COUNT(*) as count
        FROM analytics_events
        WHERE event_type = $1
          AND provider_id = $2
          AND created_at BETWEEN $3 AND $4
      `;

      const bookingsQuery = `
        SELECT COUNT(*) as count
        FROM analytics_events
        WHERE event_type = $1
          AND provider_id = $2
          AND created_at BETWEEN $3 AND $4
      `;

      const [slotsResult, bookingsResult] = await Promise.all([
        this.db.query(slotsQuery, [EventType.SLOT_SELECTED, providerId, startDate, endDate]),
        this.db.query(bookingsQuery, [EventType.BOOKING_CREATED, providerId, startDate, endDate]),
      ]);

      const slotsSelected = parseInt(slotsResult.rows[0]?.count || '0', 10);
      const bookingsCreated = parseInt(bookingsResult.rows[0]?.count || '0', 10);
      const successRate = slotsSelected > 0 ? (bookingsCreated / slotsSelected) * 100 : 0;

      return {
        slotsSelected,
        bookingsCreated,
        successRate: parseFloat(successRate.toFixed(2)),
      };
    } catch (error) {
      logger.error('Failed to calculate booking success rate', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId,
      });
      throw error;
    }
  }

  /**
   * Calculate comprehensive provider performance metrics
   */
  async calculateProviderPerformance(
    providerId: string,
    startDate: Date,
    endDate: Date
  ): Promise<ProviderPerformanceMetrics> {
    try {
      // Get CTR metrics
      const ctrMetrics = await this.calculateCTR(providerId, startDate, endDate);

      // Get booking metrics
      const bookingMetrics = await this.calculateBookingSuccessRate(providerId, startDate, endDate);

      // Get completed appointments
      const completedQuery = `
        SELECT COUNT(*) as count
        FROM appointment
        WHERE provider_id = $1
          AND status = 'Completed'
          AND created_at BETWEEN $2 AND $3
      `;

      // Get cancelled appointments
      const cancelledQuery = `
        SELECT COUNT(*) as count
        FROM appointment
        WHERE provider_id = $1
          AND status = 'Cancelled'
          AND created_at BETWEEN $2 AND $3
      `;

      // Get revenue
      const revenueQuery = `
        SELECT COALESCE(SUM(revenue), 0) as total_revenue
        FROM provider_metrics
        WHERE provider_id = $1
          AND date BETWEEN $2 AND $3
      `;

      // Get response times
      const responseTimeQuery = `
        SELECT
          AVG(avg_response_time_mins) as avg_response,
          AVG(emergency_response_time_mins) as avg_emergency,
          AVG(standard_response_time_mins) as avg_standard
        FROM provider_metrics
        WHERE provider_id = $1
          AND date BETWEEN $2 AND $3
      `;

      // Get dispute count
      const disputeQuery = `
        SELECT COALESCE(SUM(dispute_count), 0) as total_disputes
        FROM provider_metrics
        WHERE provider_id = $1
          AND date BETWEEN $2 AND $3
      `;

      const [completedResult, cancelledResult, revenueResult, responseTimeResult, disputeResult] =
        await Promise.all([
          this.db.query(completedQuery, [providerId, startDate, endDate]),
          this.db.query(cancelledQuery, [providerId, startDate, endDate]),
          this.db.query(revenueQuery, [providerId, startDate, endDate]),
          this.db.query(responseTimeQuery, [providerId, startDate, endDate]),
          this.db.query(disputeQuery, [providerId, startDate, endDate]),
        ]);

      const completed = parseInt(completedResult.rows[0]?.count || '0', 10);
      const cancelled = parseInt(cancelledResult.rows[0]?.count || '0', 10);
      const revenue = parseFloat(revenueResult.rows[0]?.total_revenue || '0');
      const avgResponseTimeMin = parseInt(responseTimeResult.rows[0]?.avg_response || '0', 10);
      const emergencyResponseTimeMin = parseInt(
        responseTimeResult.rows[0]?.avg_emergency || '0',
        10
      );
      const standardResponseTimeMin = parseInt(
        responseTimeResult.rows[0]?.avg_standard || '0',
        10
      );
      const disputeCount = parseInt(disputeResult.rows[0]?.total_disputes || '0', 10);

      const conversionRate =
        ctrMetrics.clicks > 0 ? (bookingMetrics.bookingsCreated / ctrMetrics.clicks) * 100 : 0;

      return {
        impressions: ctrMetrics.impressions,
        clicks: ctrMetrics.clicks,
        bookings: bookingMetrics.bookingsCreated,
        completed,
        cancelled,
        revenue,
        avgResponseTimeMin,
        emergencyResponseTimeMin,
        standardResponseTimeMin,
        disputeCount,
        ctr: ctrMetrics.ctr,
        conversionRate: parseFloat(conversionRate.toFixed(2)),
      };
    } catch (error) {
      logger.error('Failed to calculate provider performance', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId,
      });
      throw error;
    }
  }

  /**
   * Calculate revenue metrics
   */
  async calculateRevenueMetrics(
    providerId: string,
    startDate: Date,
    endDate: Date
  ): Promise<RevenueMetrics> {
    try {
      const query = `
        SELECT
          COALESCE(SUM(revenue), 0) as total_revenue,
          COALESCE(SUM(bookings), 0) as total_leads
        FROM provider_metrics
        WHERE provider_id = $1
          AND date BETWEEN $2 AND $3
      `;

      const result = await this.db.query(query, [providerId, startDate, endDate]);

      const totalRevenue = parseFloat(result.rows[0]?.total_revenue || '0');
      const totalLeads = parseInt(result.rows[0]?.total_leads || '0', 10);
      const paidLeads = totalLeads; // All booked leads are paid
      const averagePerLead = paidLeads > 0 ? totalRevenue / paidLeads : 0;

      return {
        totalRevenue,
        averagePerLead: parseFloat(averagePerLead.toFixed(2)),
        totalLeads,
        paidLeads,
      };
    } catch (error) {
      logger.error('Failed to calculate revenue metrics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId,
      });
      throw error;
    }
  }

  /**
   * Aggregate daily metrics for a provider
   * This should be run as a daily cron job
   */
  async aggregateDailyProviderMetrics(providerId: string, date: Date): Promise<void> {
    try {
      const startDate = new Date(date);
      startDate.setHours(0, 0, 0, 0);

      const endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);

      // Calculate all metrics for the day
      const performance = await this.calculateProviderPerformance(
        providerId,
        startDate,
        endDate
      );

      // Upsert into provider_metrics table
      const query = `
        INSERT INTO provider_metrics (
          provider_id, date, impressions, clicks, bookings, completed, cancelled,
          revenue, avg_response_time_mins, emergency_response_time_mins,
          standard_response_time_mins, dispute_count, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW())
        ON CONFLICT (provider_id, date)
        DO UPDATE SET
          impressions = EXCLUDED.impressions,
          clicks = EXCLUDED.clicks,
          bookings = EXCLUDED.bookings,
          completed = EXCLUDED.completed,
          cancelled = EXCLUDED.cancelled,
          revenue = EXCLUDED.revenue,
          avg_response_time_mins = EXCLUDED.avg_response_time_mins,
          emergency_response_time_mins = EXCLUDED.emergency_response_time_mins,
          standard_response_time_mins = EXCLUDED.standard_response_time_mins,
          dispute_count = EXCLUDED.dispute_count,
          updated_at = NOW()
      `;

      await this.db.query(query, [
        providerId,
        startDate,
        performance.impressions,
        performance.clicks,
        performance.bookings,
        performance.completed,
        performance.cancelled,
        performance.revenue,
        performance.avgResponseTimeMin,
        performance.emergencyResponseTimeMin,
        performance.standardResponseTimeMin,
        performance.disputeCount,
      ]);

      logger.info('Daily provider metrics aggregated', {
        providerId,
        date: startDate.toISOString(),
        metrics: performance,
      });
    } catch (error) {
      logger.error('Failed to aggregate daily provider metrics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId,
        date,
      });
      throw error;
    }
  }

  /**
   * Get platform-wide metrics
   */
  async getPlatformMetrics(startDate: Date, endDate: Date): Promise<any> {
    try {
      const query = `
        SELECT
          SUM(impressions) as total_impressions,
          SUM(clicks) as total_clicks,
          SUM(bookings) as total_bookings,
          SUM(completed) as total_completed,
          SUM(revenue) as total_revenue,
          AVG(avg_response_time_mins) as avg_response_time,
          COUNT(DISTINCT provider_id) as active_providers
        FROM provider_metrics
        WHERE date BETWEEN $1 AND $2
      `;

      const result = await this.db.query(query, [startDate, endDate]);
      const row = result.rows[0];

      const totalImpressions = parseInt(row?.total_impressions || '0', 10);
      const totalClicks = parseInt(row?.total_clicks || '0', 10);
      const platformCTR = totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0;

      const totalBookings = parseInt(row?.total_bookings || '0', 10);
      const bookingSuccessRate = totalClicks > 0 ? (totalBookings / totalClicks) * 100 : 0;

      return {
        totalImpressions,
        totalClicks,
        totalBookings,
        totalCompleted: parseInt(row?.total_completed || '0', 10),
        totalRevenue: parseFloat(row?.total_revenue || '0'),
        avgResponseTime: parseInt(row?.avg_response_time || '0', 10),
        activeProviders: parseInt(row?.active_providers || '0', 10),
        platformCTR: parseFloat(platformCTR.toFixed(2)),
        bookingSuccessRate: parseFloat(bookingSuccessRate.toFixed(2)),
      };
    } catch (error) {
      logger.error('Failed to get platform metrics', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }
}

export default new MetricsService();
