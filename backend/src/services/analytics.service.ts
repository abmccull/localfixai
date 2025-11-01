import { Pool } from 'pg';
import pool from '../config/database';
import logger from '../utils/logger';
import eventsService, { EventType } from './events.service';
import metricsService from './metrics.service';
import { RedisClientType } from 'redis';
import redisClient from '../config/redis';

/**
 * Time granularity for analytics queries
 */
export enum TimeGranularity {
  DAY = 'day',
  WEEK = 'week',
  MONTH = 'month',
}

/**
 * Interface for provider overview KPIs
 */
export interface ProviderOverview {
  providerId: string;
  providerName: string;
  period: {
    startDate: string;
    endDate: string;
  };
  metrics: {
    impressions: number;
    clicks: number;
    bookings: number;
    completed: number;
    ctr: number;
    conversionRate: number;
    revenue: number;
    avgRevenuePerLead: number;
  };
  sla: {
    avgResponseTime: number;
    emergencyResponseTime: number;
    standardResponseTime: number;
    slaCompliance: number; // Percentage
  };
  comparison: {
    previousPeriod: any;
    percentageChange: any;
  };
}

/**
 * Interface for impression trends
 */
export interface ImpressionTrends {
  providerId: string;
  granularity: TimeGranularity;
  data: Array<{
    date: string;
    impressions: number;
    clicks: number;
    ctr: number;
  }>;
}

/**
 * Interface for conversion funnel
 */
export interface ConversionFunnel {
  providerId: string;
  period: {
    startDate: string;
    endDate: string;
  };
  funnel: {
    impressions: number;
    clicks: number;
    slotsSelected: number;
    bookings: number;
    completed: number;
  };
  conversionRates: {
    impressionToClick: number;
    clickToSlot: number;
    slotToBooking: number;
    bookingToComplete: number;
    overallConversion: number;
  };
}

/**
 * Main analytics service for comprehensive tracking and reporting
 */
class AnalyticsService {
  private db: typeof pool;
  private redis: RedisClientType;
  private cacheTTL: number = 300; // 5 minutes

  constructor() {
    this.db = pool;
    this.redis = redisClient as unknown as RedisClientType;
  }

  /**
   * Get provider overview with KPIs
   */
  async getProviderOverview(
    providerId: string,
    startDate: Date,
    endDate: Date
  ): Promise<ProviderOverview> {
    const cacheKey = `analytics:provider:${providerId}:overview:${startDate.toISOString()}:${endDate.toISOString()}`;

    try {
      // Check cache first
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        logger.info('Provider overview retrieved from cache', { providerId });
        return JSON.parse(cached as string);
      }

      // Get provider name
      const providerQuery = `SELECT name FROM provider_org WHERE id = $1`;
      const providerResult = await this.db.query(providerQuery, [providerId]);
      const providerName = providerResult.rows[0]?.name || 'Unknown Provider';

      // Get current period metrics
      const performance = await metricsService.calculateProviderPerformance(
        providerId,
        startDate,
        endDate
      );

      const revenue = await metricsService.calculateRevenueMetrics(
        providerId,
        startDate,
        endDate
      );

      // Calculate SLA compliance
      const slaCompliance = this.calculateSLACompliance(
        performance.emergencyResponseTimeMin,
        performance.standardResponseTimeMin
      );

      // Get previous period for comparison
      const periodDiff = endDate.getTime() - startDate.getTime();
      const previousStartDate = new Date(startDate.getTime() - periodDiff);
      const previousEndDate = new Date(startDate.getTime() - 1);

      const previousPerformance = await metricsService.calculateProviderPerformance(
        providerId,
        previousStartDate,
        previousEndDate
      );

      const overview: ProviderOverview = {
        providerId,
        providerName,
        period: {
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        },
        metrics: {
          impressions: performance.impressions,
          clicks: performance.clicks,
          bookings: performance.bookings,
          completed: performance.completed,
          ctr: performance.ctr,
          conversionRate: performance.conversionRate,
          revenue: revenue.totalRevenue,
          avgRevenuePerLead: revenue.averagePerLead,
        },
        sla: {
          avgResponseTime: performance.avgResponseTimeMin,
          emergencyResponseTime: performance.emergencyResponseTimeMin,
          standardResponseTime: performance.standardResponseTimeMin,
          slaCompliance,
        },
        comparison: {
          previousPeriod: {
            impressions: previousPerformance.impressions,
            clicks: previousPerformance.clicks,
            bookings: previousPerformance.bookings,
            ctr: previousPerformance.ctr,
          },
          percentageChange: {
            impressions: this.calculatePercentageChange(
              previousPerformance.impressions,
              performance.impressions
            ),
            clicks: this.calculatePercentageChange(
              previousPerformance.clicks,
              performance.clicks
            ),
            bookings: this.calculatePercentageChange(
              previousPerformance.bookings,
              performance.bookings
            ),
            ctr: this.calculatePercentageChange(previousPerformance.ctr, performance.ctr),
          },
        },
      };

      // Cache the result
      await this.redis.setEx(cacheKey, this.cacheTTL, JSON.stringify(overview));

      logger.info('Provider overview calculated', { providerId });
      return overview;
    } catch (error) {
      logger.error('Failed to get provider overview', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId,
      });
      throw error;
    }
  }

  /**
   * Get impression trends with specified granularity
   */
  async getImpressionTrends(
    providerId: string,
    startDate: Date,
    endDate: Date,
    granularity: TimeGranularity = TimeGranularity.DAY
  ): Promise<ImpressionTrends> {
    const cacheKey = `analytics:provider:${providerId}:trends:${granularity}:${startDate.toISOString()}:${endDate.toISOString()}`;

    try {
      // Check cache
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        logger.info('Impression trends retrieved from cache', { providerId });
        return JSON.parse(cached as string);
      }

      // Build query based on granularity
      const dateFormat = this.getDateFormat(granularity);
      const query = `
        SELECT
          TO_CHAR(date, '${dateFormat}') as period,
          SUM(impressions) as impressions,
          SUM(clicks) as clicks,
          CASE
            WHEN SUM(impressions) > 0 THEN ROUND((SUM(clicks)::DECIMAL / SUM(impressions)::DECIMAL) * 100, 2)
            ELSE 0
          END as ctr
        FROM provider_metrics
        WHERE provider_id = $1
          AND date BETWEEN $2 AND $3
        GROUP BY period
        ORDER BY period ASC
      `;

      const result = await this.db.query(query, [providerId, startDate, endDate]);

      const trends: ImpressionTrends = {
        providerId,
        granularity,
        data: result.rows.map((row) => ({
          date: row.period,
          impressions: parseInt(row.impressions, 10),
          clicks: parseInt(row.clicks, 10),
          ctr: parseFloat(row.ctr),
        })),
      };

      // Cache the result
      await this.redis.setEx(cacheKey, this.cacheTTL, JSON.stringify(trends));

      logger.info('Impression trends calculated', { providerId, granularity });
      return trends;
    } catch (error) {
      logger.error('Failed to get impression trends', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId,
      });
      throw error;
    }
  }

  /**
   * Get conversion funnel analytics
   */
  async getConversionFunnel(
    providerId: string,
    startDate: Date,
    endDate: Date
  ): Promise<ConversionFunnel> {
    const cacheKey = `analytics:provider:${providerId}:funnel:${startDate.toISOString()}:${endDate.toISOString()}`;

    try {
      // Check cache
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        logger.info('Conversion funnel retrieved from cache', { providerId });
        return JSON.parse(cached as string);
      }

      // Get event counts for each funnel stage
      const impressionsQuery = `
        SELECT COUNT(*) as count
        FROM analytics_events
        WHERE event_type = $1 AND provider_id = $2 AND created_at BETWEEN $3 AND $4
      `;

      const clicksQuery = `
        SELECT COUNT(*) as count
        FROM analytics_events
        WHERE event_type = $1 AND provider_id = $2 AND created_at BETWEEN $3 AND $4
      `;

      const slotsQuery = `
        SELECT COUNT(*) as count
        FROM analytics_events
        WHERE event_type = $1 AND provider_id = $2 AND created_at BETWEEN $3 AND $4
      `;

      const bookingsQuery = `
        SELECT COUNT(*) as count
        FROM analytics_events
        WHERE event_type = $1 AND provider_id = $2 AND created_at BETWEEN $3 AND $4
      `;

      const completedQuery = `
        SELECT COUNT(*) as count
        FROM appointment
        WHERE provider_id = $1 AND status = 'Completed' AND created_at BETWEEN $2 AND $3
      `;

      const [impressionsResult, clicksResult, slotsResult, bookingsResult, completedResult] =
        await Promise.all([
          this.db.query(impressionsQuery, [
            EventType.PROVIDER_IMPRESSION,
            providerId,
            startDate,
            endDate,
          ]),
          this.db.query(clicksQuery, [EventType.CARD_CLICK, providerId, startDate, endDate]),
          this.db.query(slotsQuery, [EventType.SLOT_SELECTED, providerId, startDate, endDate]),
          this.db.query(bookingsQuery, [EventType.BOOKING_CREATED, providerId, startDate, endDate]),
          this.db.query(completedQuery, [providerId, startDate, endDate]),
        ]);

      const impressions = parseInt(impressionsResult.rows[0]?.count || '0', 10);
      const clicks = parseInt(clicksResult.rows[0]?.count || '0', 10);
      const slotsSelected = parseInt(slotsResult.rows[0]?.count || '0', 10);
      const bookings = parseInt(bookingsResult.rows[0]?.count || '0', 10);
      const completed = parseInt(completedResult.rows[0]?.count || '0', 10);

      const funnel: ConversionFunnel = {
        providerId,
        period: {
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        },
        funnel: {
          impressions,
          clicks,
          slotsSelected,
          bookings,
          completed,
        },
        conversionRates: {
          impressionToClick: impressions > 0 ? (clicks / impressions) * 100 : 0,
          clickToSlot: clicks > 0 ? (slotsSelected / clicks) * 100 : 0,
          slotToBooking: slotsSelected > 0 ? (bookings / slotsSelected) * 100 : 0,
          bookingToComplete: bookings > 0 ? (completed / bookings) * 100 : 0,
          overallConversion: impressions > 0 ? (completed / impressions) * 100 : 0,
        },
      };

      // Round conversion rates
      funnel.conversionRates.impressionToClick = parseFloat(
        funnel.conversionRates.impressionToClick.toFixed(2)
      );
      funnel.conversionRates.clickToSlot = parseFloat(
        funnel.conversionRates.clickToSlot.toFixed(2)
      );
      funnel.conversionRates.slotToBooking = parseFloat(
        funnel.conversionRates.slotToBooking.toFixed(2)
      );
      funnel.conversionRates.bookingToComplete = parseFloat(
        funnel.conversionRates.bookingToComplete.toFixed(2)
      );
      funnel.conversionRates.overallConversion = parseFloat(
        funnel.conversionRates.overallConversion.toFixed(2)
      );

      // Cache the result
      await this.redis.setEx(cacheKey, this.cacheTTL, JSON.stringify(funnel));

      logger.info('Conversion funnel calculated', { providerId });
      return funnel;
    } catch (error) {
      logger.error('Failed to get conversion funnel', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId,
      });
      throw error;
    }
  }

  /**
   * Get revenue analytics
   */
  async getRevenueAnalytics(
    providerId: string,
    startDate: Date,
    endDate: Date,
    granularity: TimeGranularity = TimeGranularity.DAY
  ): Promise<any> {
    const cacheKey = `analytics:provider:${providerId}:revenue:${granularity}:${startDate.toISOString()}:${endDate.toISOString()}`;

    try {
      // Check cache
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached as string);
      }

      const dateFormat = this.getDateFormat(granularity);
      const query = `
        SELECT
          TO_CHAR(date, '${dateFormat}') as period,
          SUM(revenue) as revenue,
          SUM(bookings) as bookings,
          CASE
            WHEN SUM(bookings) > 0 THEN ROUND(SUM(revenue) / SUM(bookings), 2)
            ELSE 0
          END as avg_revenue_per_lead
        FROM provider_metrics
        WHERE provider_id = $1
          AND date BETWEEN $2 AND $3
        GROUP BY period
        ORDER BY period ASC
      `;

      const result = await this.db.query(query, [providerId, startDate, endDate]);

      const revenueData = {
        providerId,
        granularity,
        data: result.rows.map((row) => ({
          date: row.period,
          revenue: parseFloat(row.revenue || '0'),
          bookings: parseInt(row.bookings || '0', 10),
          avgRevenuePerLead: parseFloat(row.avg_revenue_per_lead || '0'),
        })),
      };

      // Cache the result
      await this.redis.setEx(cacheKey, this.cacheTTL, JSON.stringify(revenueData));

      return revenueData;
    } catch (error) {
      logger.error('Failed to get revenue analytics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId,
      });
      throw error;
    }
  }

  /**
   * Get SLA performance metrics
   */
  async getSLAPerformance(
    providerId: string,
    startDate: Date,
    endDate: Date
  ): Promise<any> {
    const cacheKey = `analytics:provider:${providerId}:sla:${startDate.toISOString()}:${endDate.toISOString()}`;

    try {
      // Check cache
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached as string);
      }

      const query = `
        SELECT
          date,
          emergency_response_time_mins,
          standard_response_time_mins,
          avg_response_time_mins
        FROM provider_metrics
        WHERE provider_id = $1
          AND date BETWEEN $2 AND $3
        ORDER BY date ASC
      `;

      const result = await this.db.query(query, [providerId, startDate, endDate]);

      const slaData = {
        providerId,
        period: {
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        },
        data: result.rows.map((row) => {
          const emergencyCompliance =
            row.emergency_response_time_mins <= 15 ? 'compliant' : 'violated';
          const standardCompliance = row.standard_response_time_mins <= 120 ? 'compliant' : 'violated';

          return {
            date: row.date,
            emergencyResponseTime: row.emergency_response_time_mins,
            standardResponseTime: row.standard_response_time_mins,
            avgResponseTime: row.avg_response_time_mins,
            emergencyCompliance,
            standardCompliance,
          };
        }),
      };

      // Cache the result
      await this.redis.setEx(cacheKey, this.cacheTTL, JSON.stringify(slaData));

      return slaData;
    } catch (error) {
      logger.error('Failed to get SLA performance', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId,
      });
      throw error;
    }
  }

  /**
   * Get system health metrics (admin only)
   */
  async getSystemHealth(): Promise<any> {
    const cacheKey = 'analytics:system:health';

    try {
      // Check cache
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached as string);
      }

      const now = new Date();
      const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      // Get platform metrics
      const platformMetrics = await metricsService.getPlatformMetrics(last24Hours, now);

      // Get API performance
      const apiQuery = `
        SELECT
          endpoint,
          COUNT(*) as requests,
          AVG(response_time_ms) as avg_response_time,
          PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY response_time_ms) as p95_response_time,
          PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY response_time_ms) as p99_response_time,
          SUM(CASE WHEN status_code >= 500 THEN 1 ELSE 0 END) as errors
        FROM api_metrics
        WHERE created_at >= $1
        GROUP BY endpoint
        ORDER BY requests DESC
        LIMIT 10
      `;

      const apiResult = await this.db.query(apiQuery, [last24Hours]);

      // Get external API health
      const externalQuery = `
        SELECT
          provider,
          COUNT(*) as total_calls,
          SUM(CASE WHEN success = true THEN 1 ELSE 0 END) as successful_calls,
          AVG(response_time_ms) as avg_response_time
        FROM external_api_tracking
        WHERE created_at >= $1
        GROUP BY provider
      `;

      const externalResult = await this.db.query(externalQuery, [last24Hours]);

      const health = {
        timestamp: now.toISOString(),
        platform: platformMetrics,
        apiPerformance: apiResult.rows,
        externalAPIs: externalResult.rows.map((row) => ({
          provider: row.provider,
          totalCalls: parseInt(row.total_calls, 10),
          successfulCalls: parseInt(row.successful_calls, 10),
          successRate: (parseInt(row.successful_calls, 10) / parseInt(row.total_calls, 10)) * 100,
          avgResponseTime: parseFloat(row.avg_response_time),
        })),
      };

      // Cache for 1 minute
      await this.redis.setEx(cacheKey, 60, JSON.stringify(health));

      return health;
    } catch (error) {
      logger.error('Failed to get system health', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Helper: Calculate SLA compliance percentage
   */
  private calculateSLACompliance(
    emergencyResponseTime: number,
    standardResponseTime: number
  ): number {
    const emergencyCompliant = emergencyResponseTime <= 15 ? 1 : 0;
    const standardCompliant = standardResponseTime <= 120 ? 1 : 0;
    return ((emergencyCompliant + standardCompliant) / 2) * 100;
  }

  /**
   * Helper: Calculate percentage change
   */
  private calculatePercentageChange(oldValue: number, newValue: number): number {
    if (oldValue === 0) return newValue > 0 ? 100 : 0;
    return parseFloat((((newValue - oldValue) / oldValue) * 100).toFixed(2));
  }

  /**
   * Helper: Get PostgreSQL date format based on granularity
   */
  private getDateFormat(granularity: TimeGranularity): string {
    switch (granularity) {
      case TimeGranularity.DAY:
        return 'YYYY-MM-DD';
      case TimeGranularity.WEEK:
        return 'IYYY-IW';
      case TimeGranularity.MONTH:
        return 'YYYY-MM';
      default:
        return 'YYYY-MM-DD';
    }
  }

  /**
   * Clear cache for a provider
   */
  async clearProviderCache(providerId: string): Promise<void> {
    try {
      const pattern = `analytics:provider:${providerId}:*`;
      // Note: In production, use SCAN instead of KEYS for large datasets
      const keys = await this.redis.keys(pattern);
      if (keys.length > 0) {
        await this.redis.del(keys);
      }
      logger.info('Provider analytics cache cleared', { providerId, keysCleared: keys.length });
    } catch (error) {
      logger.error('Failed to clear provider cache', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId,
      });
    }
  }
}

export default new AnalyticsService();
