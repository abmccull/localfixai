import { Request, Response, NextFunction } from 'express';
import telemetryService from '../services/telemetry.service';
import logger from '../utils/logger';

/**
 * Extended Request interface to store monitoring data
 */
interface MonitoredRequest extends Request {
  startTime?: number;
  externalAPICalls?: any[];
}

/**
 * Middleware to track request/response performance and metrics
 */
export const performanceMonitoring = async (
  req: MonitoredRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  // Record start time
  req.startTime = Date.now();
  req.externalAPICalls = [];

  // Capture the original end function
  const originalEnd = res.end;
  const originalJson = res.json;

  // Override res.end to capture when response is sent
  res.end = function (chunk?: any, encoding?: any, callback?: any): Response {
    // Calculate response time
    const responseTime = Date.now() - (req.startTime || Date.now());

    // Track API performance asynchronously (don't block response)
    setImmediate(() => {
      telemetryService
        .trackAPIPerformance({
          endpoint: req.path,
          method: req.method,
          statusCode: res.statusCode,
          responseTimeMs: responseTime,
          externalAPICalls: req.externalAPICalls,
          userId: (req as any).user?.id,
          ipAddress: req.ip,
          userAgent: req.get('user-agent'),
        })
        .catch((error) => {
          logger.error('Failed to track API performance in middleware', {
            error: error instanceof Error ? error.message : 'Unknown error',
            endpoint: req.path,
          });
        });
    });

    // Log slow requests (> 200ms for API endpoints)
    if (responseTime > 200 && req.path.startsWith('/api/')) {
      logger.warn('Slow API request detected', {
        endpoint: req.path,
        method: req.method,
        responseTime,
        statusCode: res.statusCode,
      });
    }

    // Log errors
    if (res.statusCode >= 500) {
      logger.error('Server error response', {
        endpoint: req.path,
        method: req.method,
        statusCode: res.statusCode,
        responseTime,
      });
    }

    // Call original end function
    return originalEnd.call(this, chunk, encoding, callback);
  };

  // Override res.json to also track
  res.json = function (body?: any): Response {
    return originalJson.call(this, body);
  };

  next();
};

/**
 * Middleware to add external API call tracking to request context
 * This allows routes/controllers to track external API calls
 */
export const externalAPITracking = (
  req: MonitoredRequest,
  _res: Response,
  next: NextFunction
): void => {
  // Add helper function to request object to track external API calls
  (req as any).trackExternalAPI = (apiCall: any) => {
    if (!req.externalAPICalls) {
      req.externalAPICalls = [];
    }
    req.externalAPICalls.push(apiCall);
  };

  next();
};

/**
 * Middleware to track critical performance thresholds and alert
 */
export const criticalPerformanceMonitoring = (
  req: MonitoredRequest,
  res: Response,
  next: NextFunction
): void => {
  const originalEnd = res.end;

  res.end = function (chunk?: any, encoding?: any, callback?: any): Response {
    const responseTime = Date.now() - (req.startTime || Date.now());

    // Critical thresholds
    const CRITICAL_LATENCY_MS = 500;
    const SLOT_RENDER_ENDPOINT = '/api/v1/slots';
    const DISCOVERY_ENDPOINT = '/api/v1/discovery';

    // Check for critical slot render latency
    if (req.path.includes(SLOT_RENDER_ENDPOINT) && responseTime > CRITICAL_LATENCY_MS) {
      logger.error('CRITICAL: Slot render latency exceeded', {
        endpoint: req.path,
        responseTime,
        threshold: CRITICAL_LATENCY_MS,
        statusCode: res.statusCode,
      });
      // In production, this would trigger CloudWatch alarm
    }

    // Check for critical discovery latency
    if (req.path.includes(DISCOVERY_ENDPOINT) && responseTime > 200) {
      logger.warn('Discovery latency high', {
        endpoint: req.path,
        responseTime,
        threshold: 200,
        statusCode: res.statusCode,
      });
    }

    return originalEnd.call(this, chunk, encoding, callback);
  };

  next();
};

/**
 * Middleware to track request rates for rate limiting analytics
 */
export const requestRateTracking = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  // Log request for rate analytics
  logger.debug('Request received', {
    endpoint: req.path,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });

  next();
};

/**
 * Middleware to sanitize PII from monitoring data
 */
export const sanitizePII = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  // Mask sensitive fields in logs
  if (req.body) {
    const sanitized = { ...req.body };

    // Mask email
    if (sanitized.email) {
      sanitized.email = sanitized.email.replace(
        /^(.{2})(.*)(@.*)$/,
        (_match: string, p1: string, p2: string, p3: string) => p1 + '*'.repeat(p2.length) + p3
      );
    }

    // Mask phone
    if (sanitized.phone) {
      sanitized.phone = sanitized.phone.replace(/\d(?=\d{4})/g, '*');
    }

    // Store sanitized version for logging
    (req as any).sanitizedBody = sanitized;
  }

  next();
};

/**
 * Middleware to track memory usage
 */
export const memoryMonitoring = (
  _req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const memoryUsage = process.memoryUsage();

  // Log if memory usage is high (> 80% of heap limit)
  const heapUsedPercentage = (memoryUsage.heapUsed / memoryUsage.heapTotal) * 100;

  if (heapUsedPercentage > 80) {
    logger.warn('High memory usage detected', {
      heapUsedMB: Math.round(memoryUsage.heapUsed / 1024 / 1024),
      heapTotalMB: Math.round(memoryUsage.heapTotal / 1024 / 1024),
      heapUsedPercentage: heapUsedPercentage.toFixed(2),
      rssMB: Math.round(memoryUsage.rss / 1024 / 1024),
    });
  }

  next();
};

/**
 * Composite monitoring middleware that combines all monitoring features
 */
export const comprehensiveMonitoring = [
  performanceMonitoring,
  externalAPITracking,
  criticalPerformanceMonitoring,
  sanitizePII,
  memoryMonitoring,
];

export default {
  performanceMonitoring,
  externalAPITracking,
  criticalPerformanceMonitoring,
  requestRateTracking,
  sanitizePII,
  memoryMonitoring,
  comprehensiveMonitoring,
};
