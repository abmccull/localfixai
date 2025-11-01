import { Router } from 'express';
import analyticsController from '../controllers/analytics.controller';
// Note: Authentication middleware will be added when auth is implemented
// import { authenticateToken } from '../middleware/auth';

const router = Router();

// TODO: Enable authentication when auth middleware is ready
// router.use(authenticateToken);

/**
 * Dashboard Endpoint (User-specific)
 */

// GET /api/v1/analytics/dashboard
// Get dashboard analytics for the authenticated user's provider
// Note: Uses provider ID from authenticated user context
router.get('/dashboard', analyticsController.getDashboard);

/**
 * Provider Analytics Endpoints
 */

// GET /api/v1/analytics/provider/:providerId/overview
// Get provider KPI summary with period comparison
router.get('/provider/:providerId/overview', analyticsController.getProviderOverview);

// GET /api/v1/analytics/provider/:providerId/impressions
// Get impression trends with specified granularity (day/week/month)
router.get('/provider/:providerId/impressions', analyticsController.getImpressionTrends);

// GET /api/v1/analytics/provider/:providerId/conversions
// Get booking funnel and conversion rates
router.get('/provider/:providerId/conversions', analyticsController.getConversionFunnel);

// GET /api/v1/analytics/provider/:providerId/revenue
// Get revenue analytics with time-series data
router.get('/provider/:providerId/revenue', analyticsController.getRevenueAnalytics);

// GET /api/v1/analytics/provider/:providerId/performance
// Get SLA compliance metrics
router.get('/provider/:providerId/performance', analyticsController.getSLAPerformance);

/**
 * System Analytics Endpoints (Admin Only)
 */

// GET /api/v1/analytics/system/health
// Get real-time system health metrics
router.get('/system/health', analyticsController.getSystemHealth);

// GET /api/v1/analytics/system/metrics
// Get platform-wide performance metrics
router.get('/system/metrics', analyticsController.getPlatformMetrics);

/**
 * Reporting Endpoints
 */

// GET /api/v1/analytics/reports/provider/:providerId
// Generate provider performance report (JSON or CSV)
router.get('/reports/provider/:providerId', analyticsController.generateProviderReport);

// GET /api/v1/analytics/reports/territory/:territoryId
// Generate territory analytics report (JSON or CSV)
router.get('/reports/territory/:territoryId', analyticsController.generateTerritoryReport);

/**
 * Telemetry Endpoints (Admin Only)
 */

// GET /api/v1/analytics/telemetry/external-api
// Get external API usage statistics
router.get('/telemetry/external-api', analyticsController.getExternalAPIStats);

// GET /api/v1/analytics/telemetry/mcp-tools
// Get MCP tool usage statistics
router.get('/telemetry/mcp-tools', analyticsController.getMCPToolStats);

/**
 * Cache Management Endpoints
 */

// POST /api/v1/analytics/cache/clear/:providerId
// Clear analytics cache for a specific provider
router.post('/cache/clear/:providerId', analyticsController.clearProviderCache);

export default router;
