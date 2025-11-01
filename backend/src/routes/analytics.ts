import { Router } from 'express';
import analyticsController from '../controllers/analyticsController';
import { authenticateToken } from '../middleware/auth';
import rateLimit from 'express-rate-limit';

const router = Router();

// Analytics-specific rate limiter (more permissive than default)
const analyticsLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 requests per minute
  message: 'Too many analytics requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});

// Apply authentication to all analytics routes
router.use(authenticateToken);

// Apply rate limiting to all analytics routes
router.use(analyticsLimiter);

/**
 * GET /api/v1/analytics/scorecard
 * Returns 6 key metrics for dashboard scorecard
 *
 * Query Parameters:
 * - account_id (required): UUID of the provider account
 * - from_date (optional): Start date in YYYY-MM-DD format
 * - to_date (optional): End date in YYYY-MM-DD format
 *
 * Response:
 * {
 *   status: "success",
 *   data: {
 *     booked_job_revenue: number,
 *     cpbj: number,
 *     lead_to_booked_pct: number,
 *     speed_to_lead_p50: number,
 *     contact_rate: number,
 *     win_rate: number
 *   }
 * }
 *
 * Response Codes:
 * - 200: Success
 * - 400: Bad Request (missing or invalid parameters)
 * - 401: Unauthorized (no valid token)
 * - 403: Forbidden (no access to requested account)
 * - 500: Internal Server Error
 */
router.get('/scorecard', analyticsController.getScorecard.bind(analyticsController));

/**
 * GET /api/v1/analytics/funnel
 * Returns funnel metrics with conversion rates
 *
 * Query Parameters:
 * - account_id (required): UUID of the provider account
 * - from_date (optional): Start date in YYYY-MM-DD format
 * - to_date (optional): End date in YYYY-MM-DD format
 * - group_by (optional): Grouping dimension - "day", "geo", or "service"
 *
 * Response:
 * {
 *   status: "success",
 *   data: {
 *     qualified_leads: number,
 *     contacted_leads: number,
 *     booked_count: number,
 *     won_jobs: number,
 *     qualified_to_contacted_rate: number,
 *     contacted_to_booked_rate: number,
 *     booked_to_won_rate: number,
 *     overall_conversion_rate: number
 *   } | Array<object> // Array if group_by is specified
 * }
 *
 * Response Codes:
 * - 200: Success
 * - 400: Bad Request (missing or invalid parameters)
 * - 401: Unauthorized (no valid token)
 * - 403: Forbidden (no access to requested account)
 * - 500: Internal Server Error
 */
router.get('/funnel', analyticsController.getFunnel.bind(analyticsController));

/**
 * GET /api/v1/analytics/sources
 * Returns metrics by channel/campaign with trends
 *
 * Query Parameters:
 * - account_id (required): UUID of the provider account
 * - from_date (optional): Start date in YYYY-MM-DD format
 * - to_date (optional): End date in YYYY-MM-DD format
 *
 * Response:
 * {
 *   status: "success",
 *   data: [
 *     {
 *       channel: string,
 *       campaign: string | null,
 *       cpql: number,
 *       cpbj: number,
 *       revenue: number,
 *       jobs_won: number,
 *       trend: number
 *     }
 *   ],
 *   pagination: {
 *     total: number,
 *     limit: 50
 *   }
 * }
 *
 * Response Codes:
 * - 200: Success
 * - 400: Bad Request (missing or invalid parameters)
 * - 401: Unauthorized (no valid token)
 * - 403: Forbidden (no access to requested account)
 * - 500: Internal Server Error
 */
router.get('/sources', analyticsController.getSources.bind(analyticsController));

/**
 * GET /api/v1/analytics/exceptions
 * Returns actionable items requiring attention
 *
 * Query Parameters:
 * - account_id (required): UUID of the provider account
 *
 * Response:
 * {
 *   status: "success",
 *   data: [
 *     {
 *       type: "slow_response" | "win_rate_drop" | "high_spam",
 *       severity: "critical" | "high" | "medium",
 *       message: string,
 *       count: number,
 *       metadata: object
 *     }
 *   ],
 *   meta: {
 *     count: number,
 *     critical_count: number,
 *     high_count: number,
 *     medium_count: number
 *   }
 * }
 *
 * Response Codes:
 * - 200: Success
 * - 400: Bad Request (missing or invalid parameters)
 * - 401: Unauthorized (no valid token)
 * - 403: Forbidden (no access to requested account)
 * - 500: Internal Server Error
 */
router.get('/exceptions', analyticsController.getExceptions.bind(analyticsController));

/**
 * GET /api/v1/analytics/distribution/speed-to-lead
 * Returns histogram of speed-to-lead distribution
 *
 * Query Parameters:
 * - account_id (required): UUID of the provider account
 * - from_date (optional): Start date in YYYY-MM-DD format
 * - to_date (optional): End date in YYYY-MM-DD format
 *
 * Response:
 * {
 *   status: "success",
 *   data: [
 *     {
 *       bin_label: string,
 *       min_minutes: number,
 *       max_minutes: number | null,
 *       count: number,
 *       percentage: number
 *     }
 *   ],
 *   meta: {
 *     total_bins: number,
 *     total_count: number
 *   }
 * }
 *
 * Response Codes:
 * - 200: Success
 * - 400: Bad Request (missing or invalid parameters)
 * - 401: Unauthorized (no valid token)
 * - 403: Forbidden (no access to requested account)
 * - 500: Internal Server Error
 */
router.get('/distribution/speed-to-lead', analyticsController.getSpeedToLeadDistribution.bind(analyticsController));

/**
 * POST /api/v1/analytics/cache/clear
 * Clear analytics cache for a specific account
 * Requires Owner or Admin role
 *
 * Body Parameters:
 * - account_id (required): UUID of the provider account
 *
 * Response:
 * {
 *   status: "success",
 *   message: "Analytics cache cleared successfully"
 * }
 *
 * Response Codes:
 * - 200: Success
 * - 400: Bad Request (missing or invalid parameters)
 * - 401: Unauthorized (no valid token)
 * - 403: Forbidden (no access to requested account or insufficient role)
 * - 500: Internal Server Error
 */
router.post('/cache/clear', analyticsController.clearCache.bind(analyticsController));

export default router;
