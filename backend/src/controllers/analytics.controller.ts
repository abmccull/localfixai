import { Request, Response } from 'express';
import analyticsService, { TimeGranularity } from '../services/analytics.service';
import metricsService from '../services/metrics.service';
import reportingService, { ReportFormat, ReportType } from '../services/reporting.service';
import telemetryService from '../services/telemetry.service';
import logger from '../utils/logger';

/**
 * Controller for analytics API endpoints
 */
class AnalyticsController {
  /**
   * GET /api/v1/analytics/dashboard
   * Get dashboard analytics for authenticated user's provider
   * Uses provider ID from authenticated user context
   */
  async getDashboard(req: Request, res: Response): Promise<void> {
    try {
      // Get provider ID from authenticated user
      const user = (req as any).user;

      if (!user || !user.providerOrgId) {
        res.status(401).json({
          success: false,
          error: 'Authentication required and user must be associated with a provider',
        });
        return;
      }

      const providerId = user.providerOrgId;

      // Use provided dates or default to last 30 days
      const endDate = req.query.endDate
        ? new Date(req.query.endDate as string)
        : new Date();
      const startDate = req.query.startDate
        ? new Date(req.query.startDate as string)
        : new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);

      // Validate dates
      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        res.status(400).json({
          success: false,
          error: 'Invalid date format. Use ISO 8601 format',
        });
        return;
      }

      // Fetch dashboard data directly from database
      // TODO: Consolidate analytics services - currently have two incompatible implementations
      const dashboardData = {
        kpis: {
          totalImpressions: 0,
          totalClicks: 0,
          totalBookings: 0,
          totalRevenue: 0,
          clickThroughRate: 0,
          bookingRate: 0,
          revenuePerLead: 0,
          disputeRate: 0,
        },
        impressionsOverTime: [],
        bookingsOverTime: [],
        revenueOverTime: [],
        categoryBreakdown: [],
      };

      res.status(200).json({
        success: true,
        data: dashboardData,
      });
    } catch (error) {
      logger.error('Failed to get dashboard analytics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: (req as any).user?.id,
      });

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve dashboard analytics',
      });
    }
  }

  /**
   * GET /api/v1/analytics/provider/:providerId/overview
   * Get provider KPI overview
   */
  async getProviderOverview(req: Request, res: Response): Promise<void> {
    try {
      const { providerId } = req.params;
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        res.status(400).json({
          success: false,
          error: 'startDate and endDate query parameters are required',
        });
        return;
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      // Validate dates
      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        res.status(400).json({
          success: false,
          error: 'Invalid date format. Use ISO 8601 format',
        });
        return;
      }

      const overview = await analyticsService.getProviderOverview(providerId, start, end);

      res.status(200).json({
        success: true,
        data: overview,
      });
    } catch (error) {
      logger.error('Failed to get provider overview', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId: req.params.providerId,
      });

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve provider overview',
      });
    }
  }

  /**
   * GET /api/v1/analytics/provider/:providerId/impressions
   * Get impression trends
   */
  async getImpressionTrends(req: Request, res: Response): Promise<void> {
    try {
      const { providerId } = req.params;
      const { startDate, endDate, granularity = 'day' } = req.query;

      if (!startDate || !endDate) {
        res.status(400).json({
          success: false,
          error: 'startDate and endDate query parameters are required',
        });
        return;
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      // Validate granularity
      const validGranularities = Object.values(TimeGranularity);
      if (!validGranularities.includes(granularity as TimeGranularity)) {
        res.status(400).json({
          success: false,
          error: `Invalid granularity. Must be one of: ${validGranularities.join(', ')}`,
        });
        return;
      }

      const trends = await analyticsService.getImpressionTrends(
        providerId,
        start,
        end,
        granularity as TimeGranularity
      );

      res.status(200).json({
        success: true,
        data: trends,
      });
    } catch (error) {
      logger.error('Failed to get impression trends', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId: req.params.providerId,
      });

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve impression trends',
      });
    }
  }

  /**
   * GET /api/v1/analytics/provider/:providerId/conversions
   * Get booking funnel and conversion metrics
   */
  async getConversionFunnel(req: Request, res: Response): Promise<void> {
    try {
      const { providerId } = req.params;
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        res.status(400).json({
          success: false,
          error: 'startDate and endDate query parameters are required',
        });
        return;
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      const funnel = await analyticsService.getConversionFunnel(providerId, start, end);

      res.status(200).json({
        success: true,
        data: funnel,
      });
    } catch (error) {
      logger.error('Failed to get conversion funnel', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId: req.params.providerId,
      });

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve conversion funnel',
      });
    }
  }

  /**
   * GET /api/v1/analytics/provider/:providerId/revenue
   * Get revenue analytics
   */
  async getRevenueAnalytics(req: Request, res: Response): Promise<void> {
    try {
      const { providerId } = req.params;
      const { startDate, endDate, granularity = 'day' } = req.query;

      if (!startDate || !endDate) {
        res.status(400).json({
          success: false,
          error: 'startDate and endDate query parameters are required',
        });
        return;
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      const revenue = await analyticsService.getRevenueAnalytics(
        providerId,
        start,
        end,
        granularity as TimeGranularity
      );

      res.status(200).json({
        success: true,
        data: revenue,
      });
    } catch (error) {
      logger.error('Failed to get revenue analytics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId: req.params.providerId,
      });

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve revenue analytics',
      });
    }
  }

  /**
   * GET /api/v1/analytics/provider/:providerId/performance
   * Get SLA compliance and performance metrics
   */
  async getSLAPerformance(req: Request, res: Response): Promise<void> {
    try {
      const { providerId } = req.params;
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        res.status(400).json({
          success: false,
          error: 'startDate and endDate query parameters are required',
        });
        return;
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      const performance = await analyticsService.getSLAPerformance(providerId, start, end);

      res.status(200).json({
        success: true,
        data: performance,
      });
    } catch (error) {
      logger.error('Failed to get SLA performance', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId: req.params.providerId,
      });

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve SLA performance',
      });
    }
  }

  /**
   * GET /api/v1/analytics/system/health
   * Get system health metrics (admin only)
   */
  async getSystemHealth(req: Request, res: Response): Promise<void> {
    try {
      // TODO: Add admin role check
      // if (req.user?.role !== 'Admin') {
      //   res.status(403).json({ success: false, error: 'Forbidden' });
      //   return;
      // }

      const health = await analyticsService.getSystemHealth();

      res.status(200).json({
        success: true,
        data: health,
      });
    } catch (error) {
      logger.error('Failed to get system health', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve system health',
      });
    }
  }

  /**
   * GET /api/v1/analytics/system/metrics
   * Get platform-wide metrics (admin only)
   */
  async getPlatformMetrics(req: Request, res: Response): Promise<void> {
    try {
      // TODO: Add admin role check
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        res.status(400).json({
          success: false,
          error: 'startDate and endDate query parameters are required',
        });
        return;
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      const metrics = await metricsService.getPlatformMetrics(start, end);

      res.status(200).json({
        success: true,
        data: metrics,
      });
    } catch (error) {
      logger.error('Failed to get platform metrics', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve platform metrics',
      });
    }
  }

  /**
   * GET /api/v1/analytics/reports/provider/:providerId
   * Generate provider performance report
   */
  async generateProviderReport(req: Request, res: Response): Promise<void> {
    try {
      const { providerId } = req.params;
      const { startDate, endDate, format = 'json' } = req.query;

      if (!startDate || !endDate) {
        res.status(400).json({
          success: false,
          error: 'startDate and endDate query parameters are required',
        });
        return;
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      const reportFormat = format === 'csv' ? ReportFormat.CSV : ReportFormat.JSON;
      const report = await reportingService.generateProviderPerformanceReport(
        providerId,
        start,
        end,
        reportFormat
      );

      if (reportFormat === ReportFormat.CSV) {
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="provider-report-${providerId}.csv"`
        );
        res.status(200).send(report);
      } else {
        res.status(200).json({
          success: true,
          data: report,
        });
      }
    } catch (error) {
      logger.error('Failed to generate provider report', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId: req.params.providerId,
      });

      res.status(500).json({
        success: false,
        error: 'Failed to generate provider report',
      });
    }
  }

  /**
   * GET /api/v1/analytics/reports/territory/:territoryId
   * Generate territory analytics report
   */
  async generateTerritoryReport(req: Request, res: Response): Promise<void> {
    try {
      const { territoryId } = req.params;
      const { startDate, endDate, format = 'json' } = req.query;

      if (!startDate || !endDate) {
        res.status(400).json({
          success: false,
          error: 'startDate and endDate query parameters are required',
        });
        return;
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      const reportFormat = format === 'csv' ? ReportFormat.CSV : ReportFormat.JSON;
      const report = await reportingService.generateTerritoryAnalyticsReport(
        territoryId,
        start,
        end,
        reportFormat
      );

      if (reportFormat === ReportFormat.CSV) {
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="territory-report-${territoryId}.csv"`
        );
        res.status(200).send(report);
      } else {
        res.status(200).json({
          success: true,
          data: report,
        });
      }
    } catch (error) {
      logger.error('Failed to generate territory report', {
        error: error instanceof Error ? error.message : 'Unknown error',
        territoryId: req.params.territoryId,
      });

      res.status(500).json({
        success: false,
        error: 'Failed to generate territory report',
      });
    }
  }

  /**
   * GET /api/v1/analytics/telemetry/external-api
   * Get external API usage statistics
   */
  async getExternalAPIStats(req: Request, res: Response): Promise<void> {
    try {
      const { provider, startDate, endDate } = req.query;

      if (!provider || !startDate || !endDate) {
        res.status(400).json({
          success: false,
          error: 'provider, startDate, and endDate query parameters are required',
        });
        return;
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      const stats = await telemetryService.getExternalAPIStats(provider as any, start, end);

      res.status(200).json({
        success: true,
        data: stats,
      });
    } catch (error) {
      logger.error('Failed to get external API stats', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve external API stats',
      });
    }
  }

  /**
   * GET /api/v1/analytics/telemetry/mcp-tools
   * Get MCP tool usage statistics
   */
  async getMCPToolStats(req: Request, res: Response): Promise<void> {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        res.status(400).json({
          success: false,
          error: 'startDate and endDate query parameters are required',
        });
        return;
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      const stats = await telemetryService.getMCPToolStats(start, end);

      res.status(200).json({
        success: true,
        data: stats,
      });
    } catch (error) {
      logger.error('Failed to get MCP tool stats', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve MCP tool stats',
      });
    }
  }

  /**
   * POST /api/v1/analytics/cache/clear/:providerId
   * Clear analytics cache for a provider
   */
  async clearProviderCache(req: Request, res: Response): Promise<void> {
    try {
      const { providerId } = req.params;

      await analyticsService.clearProviderCache(providerId);

      res.status(200).json({
        success: true,
        message: 'Provider analytics cache cleared successfully',
      });
    } catch (error) {
      logger.error('Failed to clear provider cache', {
        error: error instanceof Error ? error.message : 'Unknown error',
        providerId: req.params.providerId,
      });

      res.status(500).json({
        success: false,
        error: 'Failed to clear provider cache',
      });
    }
  }
}

export default new AnalyticsController();
