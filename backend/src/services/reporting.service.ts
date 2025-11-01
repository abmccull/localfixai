import { Pool } from 'pg';
import pool from '../config/database';
import logger from '../utils/logger';
import metricsService from './metrics.service';
import analyticsService, { TimeGranularity } from './analytics.service';

/**
 * Report format options
 */
export enum ReportFormat {
  JSON = 'json',
  CSV = 'csv',
}

/**
 * Report type enumeration
 */
export enum ReportType {
  PROVIDER_PERFORMANCE = 'provider_performance',
  TERRITORY_ANALYTICS = 'territory_analytics',
  PLATFORM_HEALTH = 'platform_health',
  REVENUE_SUMMARY = 'revenue_summary',
}

/**
 * Interface for provider performance report
 */
export interface ProviderPerformanceReport {
  providerId: string;
  providerName: string;
  reportPeriod: {
    startDate: string;
    endDate: string;
  };
  summary: {
    totalImpressions: number;
    totalClicks: number;
    totalBookings: number;
    totalCompleted: number;
    totalRevenue: number;
    averageCTR: number;
    averageConversionRate: number;
  };
  dailyMetrics: Array<{
    date: string;
    impressions: number;
    clicks: number;
    bookings: number;
    revenue: number;
    ctr: number;
  }>;
  slaCompliance: {
    avgResponseTime: number;
    emergencyResponseTime: number;
    standardResponseTime: number;
    complianceRate: number;
  };
}

/**
 * Interface for territory analytics report
 */
export interface TerritoryAnalyticsReport {
  territoryId: string;
  territoryName: string;
  category: string;
  reportPeriod: {
    startDate: string;
    endDate: string;
  };
  summary: {
    activeProviders: number;
    totalLeads: number;
    totalBookings: number;
    conversionRate: number;
    totalRevenue: number;
  };
  topProviders: Array<{
    providerId: string;
    providerName: string;
    bookings: number;
    revenue: number;
    ctr: number;
  }>;
}

/**
 * Reporting service for generating analytics reports
 */
class ReportingService {
  private db: typeof pool;

  constructor() {
    this.db = pool;
  }

  /**
   * Generate daily provider performance report
   */
  async generateProviderPerformanceReport(
    providerId: string,
    startDate: Date,
    endDate: Date,
    format: ReportFormat = ReportFormat.JSON
  ): Promise<string | ProviderPerformanceReport> {
    try {
      // Get provider name
      const providerQuery = `SELECT name FROM provider_org WHERE id = $1`;
      const providerResult = await this.db.query(providerQuery, [providerId]);
      const providerName = providerResult.rows[0]?.name || 'Unknown Provider';

      // Get summary metrics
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

      // Get daily metrics
      const dailyQuery = `
        SELECT
          date,
          impressions,
          clicks,
          bookings,
          revenue,
          CASE
            WHEN impressions > 0 THEN ROUND((clicks::DECIMAL / impressions::DECIMAL) * 100, 2)
            ELSE 0
          END as ctr
        FROM provider_metrics
        WHERE provider_id = $1
          AND date BETWEEN $2 AND $3
        ORDER BY date ASC
      `;

      const dailyResult = await this.db.query(dailyQuery, [providerId, startDate, endDate]);

      const report: ProviderPerformanceReport = {
        providerId,
        providerName,
        reportPeriod: {
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        },
        summary: {
          totalImpressions: performance.impressions,
          totalClicks: performance.clicks,
          totalBookings: performance.bookings,
          totalCompleted: performance.completed,
          totalRevenue: revenue.totalRevenue,
          averageCTR: performance.ctr,
          averageConversionRate: performance.conversionRate,
        },
        dailyMetrics: dailyResult.rows.map((row) => ({
          date: row.date,
          impressions: parseInt(row.impressions, 10),
          clicks: parseInt(row.clicks, 10),
          bookings: parseInt(row.bookings, 10),
          revenue: parseFloat(row.revenue),
          ctr: parseFloat(row.ctr),
        })),
        slaCompliance: {
          avgResponseTime: performance.avgResponseTimeMin,
          emergencyResponseTime: performance.emergencyResponseTimeMin,
          standardResponseTime: performance.standardResponseTimeMin,
          complianceRate: this.calculateSLACompliance(
            performance.emergencyResponseTimeMin,
            performance.standardResponseTimeMin
          ),
        },
      };

      logger.info('Provider performance report generated', {
        providerId,
        period: `${startDate.toISOString()} - ${endDate.toISOString()}`,
      });

      if (format === ReportFormat.CSV) {
        return this.convertReportToCSV(report);
      }

      return report;
    } catch (error) {
      logger.error('Failed to generate provider performance report', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId,
      });
      throw error;
    }
  }

  /**
   * Generate weekly territory analytics report
   */
  async generateTerritoryAnalyticsReport(
    territoryId: string,
    startDate: Date,
    endDate: Date,
    format: ReportFormat = ReportFormat.JSON
  ): Promise<string | TerritoryAnalyticsReport> {
    try {
      // Get territory details
      const territoryQuery = `
        SELECT name, category, active_provider_ids
        FROM territory
        WHERE id = $1
      `;

      const territoryResult = await this.db.query(territoryQuery, [territoryId]);
      const territory = territoryResult.rows[0];

      if (!territory) {
        throw new Error('Territory not found');
      }

      // Get leads in this territory
      const leadsQuery = `
        SELECT COUNT(*) as total_leads,
               SUM(CASE WHEN status = 'Booked' THEN 1 ELSE 0 END) as total_bookings
        FROM lead
        WHERE territory_id = $1
          AND created_at BETWEEN $2 AND $3
      `;

      const leadsResult = await this.db.query(leadsQuery, [territoryId, startDate, endDate]);

      const totalLeads = parseInt(leadsResult.rows[0]?.total_leads || '0', 10);
      const totalBookings = parseInt(leadsResult.rows[0]?.total_bookings || '0', 10);
      const conversionRate = totalLeads > 0 ? (totalBookings / totalLeads) * 100 : 0;

      // Get revenue for territory
      const revenueQuery = `
        SELECT COALESCE(SUM(pm.revenue), 0) as total_revenue
        FROM provider_metrics pm
        WHERE pm.provider_id = ANY($1::uuid[])
          AND pm.date BETWEEN $2 AND $3
      `;

      const revenueResult = await this.db.query(revenueQuery, [
        territory.active_provider_ids,
        startDate,
        endDate,
      ]);

      const totalRevenue = parseFloat(revenueResult.rows[0]?.total_revenue || '0');

      // Get top providers in territory
      const topProvidersQuery = `
        SELECT
          po.id,
          po.name,
          COALESCE(SUM(pm.bookings), 0) as bookings,
          COALESCE(SUM(pm.revenue), 0) as revenue,
          CASE
            WHEN SUM(pm.impressions) > 0
            THEN ROUND((SUM(pm.clicks)::DECIMAL / SUM(pm.impressions)::DECIMAL) * 100, 2)
            ELSE 0
          END as ctr
        FROM provider_org po
        LEFT JOIN provider_metrics pm ON po.id = pm.provider_id
          AND pm.date BETWEEN $2 AND $3
        WHERE po.id = ANY($1::uuid[])
        GROUP BY po.id, po.name
        ORDER BY bookings DESC
        LIMIT 10
      `;

      const topProvidersResult = await this.db.query(topProvidersQuery, [
        territory.active_provider_ids,
        startDate,
        endDate,
      ]);

      const report: TerritoryAnalyticsReport = {
        territoryId,
        territoryName: territory.name,
        category: territory.category,
        reportPeriod: {
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        },
        summary: {
          activeProviders: territory.active_provider_ids?.length || 0,
          totalLeads,
          totalBookings,
          conversionRate: parseFloat(conversionRate.toFixed(2)),
          totalRevenue,
        },
        topProviders: topProvidersResult.rows.map((row) => ({
          providerId: row.id,
          providerName: row.name,
          bookings: parseInt(row.bookings, 10),
          revenue: parseFloat(row.revenue),
          ctr: parseFloat(row.ctr),
        })),
      };

      logger.info('Territory analytics report generated', {
        territoryId,
        period: `${startDate.toISOString()} - ${endDate.toISOString()}`,
      });

      if (format === ReportFormat.CSV) {
        return this.convertTerritoryReportToCSV(report);
      }

      return report;
    } catch (error) {
      logger.error('Failed to generate territory analytics report', {
        error: error instanceof Error ? error.message : 'Unknown error',
        territoryId,
      });
      throw error;
    }
  }

  /**
   * Generate monthly platform health report
   */
  async generatePlatformHealthReport(
    startDate: Date,
    endDate: Date,
    format: ReportFormat = ReportFormat.JSON
  ): Promise<any> {
    try {
      // Get platform metrics
      const platformMetrics = await metricsService.getPlatformMetrics(startDate, endDate);

      // Get discovery metrics
      const discoveryQuery = `
        SELECT
          AVG(precision) as avg_precision,
          AVG(recall) as avg_recall,
          COUNT(*) as total_searches
        FROM discovery_metrics
        WHERE created_at BETWEEN $1 AND $2
      `;

      const discoveryResult = await this.db.query(discoveryQuery, [startDate, endDate]);

      // Get API performance
      const apiQuery = `
        SELECT
          endpoint,
          COUNT(*) as total_requests,
          AVG(response_time_ms) as avg_response_time,
          PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY response_time_ms) as p95_response_time
        FROM api_metrics
        WHERE created_at BETWEEN $1 AND $2
        GROUP BY endpoint
        ORDER BY total_requests DESC
        LIMIT 10
      `;

      const apiResult = await this.db.query(apiQuery, [startDate, endDate]);

      // Get external API stats
      const externalQuery = `
        SELECT
          provider,
          COUNT(*) as total_calls,
          SUM(CASE WHEN success = true THEN 1 ELSE 0 END) as successful_calls,
          AVG(response_time_ms) as avg_response_time
        FROM external_api_tracking
        WHERE created_at BETWEEN $1 AND $2
        GROUP BY provider
      `;

      const externalResult = await this.db.query(externalQuery, [startDate, endDate]);

      const report = {
        reportPeriod: {
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        },
        platformMetrics: {
          ...platformMetrics,
          avgPrecision: parseFloat(discoveryResult.rows[0]?.avg_precision || '0'),
          avgRecall: parseFloat(discoveryResult.rows[0]?.avg_recall || '0'),
          totalSearches: parseInt(discoveryResult.rows[0]?.total_searches || '0', 10),
        },
        apiPerformance: apiResult.rows.map((row) => ({
          endpoint: row.endpoint,
          totalRequests: parseInt(row.total_requests, 10),
          avgResponseTime: parseFloat(row.avg_response_time),
          p95ResponseTime: parseFloat(row.p95_response_time),
        })),
        externalAPIs: externalResult.rows.map((row) => ({
          provider: row.provider,
          totalCalls: parseInt(row.total_calls, 10),
          successfulCalls: parseInt(row.successful_calls, 10),
          successRate: (parseInt(row.successful_calls, 10) / parseInt(row.total_calls, 10)) * 100,
          avgResponseTime: parseFloat(row.avg_response_time),
        })),
      };

      logger.info('Platform health report generated', {
        period: `${startDate.toISOString()} - ${endDate.toISOString()}`,
      });

      if (format === ReportFormat.CSV) {
        return this.convertPlatformReportToCSV(report);
      }

      return report;
    } catch (error) {
      logger.error('Failed to generate platform health report', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Generate custom date range export
   */
  async generateCustomExport(
    reportType: ReportType,
    entityId: string,
    startDate: Date,
    endDate: Date,
    format: ReportFormat = ReportFormat.JSON
  ): Promise<any> {
    try {
      switch (reportType) {
        case ReportType.PROVIDER_PERFORMANCE:
          return this.generateProviderPerformanceReport(entityId, startDate, endDate, format);

        case ReportType.TERRITORY_ANALYTICS:
          return this.generateTerritoryAnalyticsReport(entityId, startDate, endDate, format);

        case ReportType.PLATFORM_HEALTH:
          return this.generatePlatformHealthReport(startDate, endDate, format);

        default:
          throw new Error(`Unsupported report type: ${reportType}`);
      }
    } catch (error) {
      logger.error('Failed to generate custom export', {
        error: error instanceof Error ? error.message : 'Unknown error',
        reportType,
        entityId,
      });
      throw error;
    }
  }

  /**
   * Schedule automated reports (to be called by cron job)
   */
  async scheduleAutomatedReports(): Promise<void> {
    try {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Generate reports for all active providers
      const providersQuery = `
        SELECT id FROM provider_org
        WHERE google_data IS NOT NULL
      `;

      const providersResult = await this.db.query(providersQuery);

      for (const provider of providersResult.rows) {
        await this.generateProviderPerformanceReport(
          provider.id,
          yesterday,
          today,
          ReportFormat.JSON
        );
      }

      logger.info('Automated reports scheduled and generated', {
        providerCount: providersResult.rows.length,
        date: yesterday.toISOString(),
      });
    } catch (error) {
      logger.error('Failed to schedule automated reports', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Helper: Calculate SLA compliance
   */
  private calculateSLACompliance(emergencyResponseTime: number, standardResponseTime: number): number {
    const emergencyCompliant = emergencyResponseTime <= 15 ? 1 : 0;
    const standardCompliant = standardResponseTime <= 120 ? 1 : 0;
    return ((emergencyCompliant + standardCompliant) / 2) * 100;
  }

  /**
   * Helper: Convert provider report to CSV
   */
  private convertReportToCSV(report: ProviderPerformanceReport): string {
    const headers = ['Date', 'Impressions', 'Clicks', 'Bookings', 'Revenue', 'CTR (%)'];
    const rows = report.dailyMetrics.map((metric) => [
      metric.date,
      metric.impressions,
      metric.clicks,
      metric.bookings,
      metric.revenue.toFixed(2),
      metric.ctr.toFixed(2),
    ]);

    const csvLines = [
      `Provider Performance Report: ${report.providerName}`,
      `Period: ${report.reportPeriod.startDate} to ${report.reportPeriod.endDate}`,
      '',
      headers.join(','),
      ...rows.map((row) => row.join(',')),
      '',
      'Summary',
      `Total Impressions,${report.summary.totalImpressions}`,
      `Total Clicks,${report.summary.totalClicks}`,
      `Total Bookings,${report.summary.totalBookings}`,
      `Total Revenue,${report.summary.totalRevenue.toFixed(2)}`,
      `Average CTR,${report.summary.averageCTR.toFixed(2)}%`,
    ];

    return csvLines.join('\n');
  }

  /**
   * Helper: Convert territory report to CSV
   */
  private convertTerritoryReportToCSV(report: TerritoryAnalyticsReport): string {
    const headers = ['Provider Name', 'Bookings', 'Revenue', 'CTR (%)'];
    const rows = report.topProviders.map((provider) => [
      provider.providerName,
      provider.bookings,
      provider.revenue.toFixed(2),
      provider.ctr.toFixed(2),
    ]);

    const csvLines = [
      `Territory Analytics Report: ${report.territoryName}`,
      `Category: ${report.category}`,
      `Period: ${report.reportPeriod.startDate} to ${report.reportPeriod.endDate}`,
      '',
      headers.join(','),
      ...rows.map((row) => row.join(',')),
      '',
      'Summary',
      `Active Providers,${report.summary.activeProviders}`,
      `Total Leads,${report.summary.totalLeads}`,
      `Total Bookings,${report.summary.totalBookings}`,
      `Conversion Rate,${report.summary.conversionRate.toFixed(2)}%`,
      `Total Revenue,${report.summary.totalRevenue.toFixed(2)}`,
    ];

    return csvLines.join('\n');
  }

  /**
   * Helper: Convert platform report to CSV
   */
  private convertPlatformReportToCSV(report: any): string {
    const csvLines = [
      `Platform Health Report`,
      `Period: ${report.reportPeriod.startDate} to ${report.reportPeriod.endDate}`,
      '',
      'Platform Metrics',
      `Total Impressions,${report.platformMetrics.totalImpressions}`,
      `Total Clicks,${report.platformMetrics.totalClicks}`,
      `Total Bookings,${report.platformMetrics.totalBookings}`,
      `Platform CTR,${report.platformMetrics.platformCTR.toFixed(2)}%`,
      `Avg Precision,${report.platformMetrics.avgPrecision.toFixed(2)}%`,
      `Avg Recall,${report.platformMetrics.avgRecall.toFixed(2)}%`,
    ];

    return csvLines.join('\n');
  }
}

export default new ReportingService();
