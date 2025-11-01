import { Pool } from 'pg';
import pool from '../config/database';
import logger from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

/**
 * External API providers for tracking
 */
export enum ExternalAPIProvider {
  OPENAI = 'openai',
  GOOGLE_PLACES = 'google_places',
  GOOGLE_CALENDAR = 'google_calendar',
  STRIPE = 'stripe',
  SENDGRID = 'sendgrid',
  TWILIO = 'twilio',
}

/**
 * Interface for tracking external API calls
 */
export interface ExternalAPICall {
  provider: ExternalAPIProvider;
  endpoint: string;
  method: string;
  statusCode?: number;
  responseTimeMs: number;
  success: boolean;
  errorMessage?: string;
  tokensUsed?: number;
  cost?: number;
  metadata?: Record<string, any>;
}

/**
 * Interface for tracking MCP tool calls
 */
export interface MCPToolCall {
  toolName: string;
  durationMs: number;
  success: boolean;
  parameters?: Record<string, any>;
  result?: Record<string, any>;
  errorMessage?: string;
  sessionId?: string;
}

/**
 * Interface for API performance tracking
 */
export interface APIPerformance {
  endpoint: string;
  method: string;
  statusCode: number;
  responseTimeMs: number;
  externalAPICalls?: ExternalAPICall[];
  errorMessage?: string;
  userId?: string;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Telemetry service for comprehensive system monitoring
 */
class TelemetryService {
  private db: typeof pool;

  constructor() {
    this.db = pool;
  }

  /**
   * Track external API call
   */
  async trackExternalAPICall(call: ExternalAPICall): Promise<string> {
    try {
      const query = `
        INSERT INTO external_api_tracking (
          id, provider, endpoint, method, status_code, response_time_ms,
          success, error_message, tokens_used, cost, metadata, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
        RETURNING id
      `;

      const id = uuidv4();
      const values = [
        id,
        call.provider,
        call.endpoint,
        call.method,
        call.statusCode || null,
        call.responseTimeMs,
        call.success,
        call.errorMessage || null,
        call.tokensUsed || null,
        call.cost || null,
        JSON.stringify(call.metadata || {}),
      ];

      await this.db.query(query, values);

      logger.info('External API call tracked', {
        id,
        provider: call.provider,
        endpoint: call.endpoint,
        responseTimeMs: call.responseTimeMs,
        success: call.success,
      });

      return id;
    } catch (error) {
      logger.error('Failed to track external API call', {
        error: error instanceof Error ? error.message : 'Unknown error',
        call,
      });
      throw error;
    }
  }

  /**
   * Track MCP tool invocation
   */
  async trackMCPToolCall(toolCall: MCPToolCall): Promise<string> {
    try {
      const query = `
        INSERT INTO mcp_tool_tracking (
          id, tool_name, duration_ms, success, parameters, result,
          error_message, session_id, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
        RETURNING id
      `;

      const id = uuidv4();
      const values = [
        id,
        toolCall.toolName,
        toolCall.durationMs,
        toolCall.success,
        JSON.stringify(toolCall.parameters || {}),
        JSON.stringify(toolCall.result || {}),
        toolCall.errorMessage || null,
        toolCall.sessionId || null,
      ];

      await this.db.query(query, values);

      logger.info('MCP tool call tracked', {
        id,
        toolName: toolCall.toolName,
        durationMs: toolCall.durationMs,
        success: toolCall.success,
      });

      return id;
    } catch (error) {
      logger.error('Failed to track MCP tool call', {
        error: error instanceof Error ? error.message : 'Unknown error',
        toolCall,
      });
      throw error;
    }
  }

  /**
   * Track API endpoint performance
   */
  async trackAPIPerformance(performance: APIPerformance): Promise<string> {
    try {
      const query = `
        INSERT INTO api_metrics (
          id, endpoint, method, status_code, response_time_ms,
          external_api_calls, error_message, user_id, ip_address,
          user_agent, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
        RETURNING id
      `;

      const id = uuidv4();
      const values = [
        id,
        performance.endpoint,
        performance.method,
        performance.statusCode,
        performance.responseTimeMs,
        JSON.stringify(performance.externalAPICalls || []),
        performance.errorMessage || null,
        performance.userId || null,
        performance.ipAddress || null,
        performance.userAgent || null,
      ];

      await this.db.query(query, values);

      logger.debug('API performance tracked', {
        id,
        endpoint: performance.endpoint,
        responseTimeMs: performance.responseTimeMs,
        statusCode: performance.statusCode,
      });

      return id;
    } catch (error) {
      logger.error('Failed to track API performance', {
        error: error instanceof Error ? error.message : 'Unknown error',
        performance,
      });
      throw error;
    }
  }

  /**
   * Track OpenAI API usage
   */
  async trackOpenAIUsage(
    endpoint: string,
    responseTimeMs: number,
    tokensUsed: number,
    cost: number,
    success: boolean,
    errorMessage?: string,
    metadata?: Record<string, any>
  ): Promise<string> {
    return this.trackExternalAPICall({
      provider: ExternalAPIProvider.OPENAI,
      endpoint,
      method: 'POST',
      responseTimeMs,
      success,
      errorMessage,
      tokensUsed,
      cost,
      metadata,
    });
  }

  /**
   * Track Google API usage
   */
  async trackGoogleAPIUsage(
    apiType: 'places' | 'calendar',
    endpoint: string,
    method: string,
    responseTimeMs: number,
    success: boolean,
    statusCode?: number,
    errorMessage?: string
  ): Promise<string> {
    const provider =
      apiType === 'places'
        ? ExternalAPIProvider.GOOGLE_PLACES
        : ExternalAPIProvider.GOOGLE_CALENDAR;

    return this.trackExternalAPICall({
      provider,
      endpoint,
      method,
      statusCode,
      responseTimeMs,
      success,
      errorMessage,
    });
  }

  /**
   * Track Stripe API usage
   */
  async trackStripeUsage(
    endpoint: string,
    method: string,
    responseTimeMs: number,
    success: boolean,
    statusCode?: number,
    errorMessage?: string,
    metadata?: Record<string, any>
  ): Promise<string> {
    return this.trackExternalAPICall({
      provider: ExternalAPIProvider.STRIPE,
      endpoint,
      method,
      statusCode,
      responseTimeMs,
      success,
      errorMessage,
      metadata,
    });
  }

  /**
   * Get external API performance statistics
   */
  async getExternalAPIStats(
    provider: ExternalAPIProvider,
    startDate: Date,
    endDate: Date
  ): Promise<any> {
    try {
      const query = `
        SELECT
          endpoint,
          COUNT(*) as total_calls,
          SUM(CASE WHEN success = true THEN 1 ELSE 0 END) as successful_calls,
          AVG(response_time_ms) as avg_response_time,
          MAX(response_time_ms) as max_response_time,
          MIN(response_time_ms) as min_response_time,
          PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY response_time_ms) as p95_response_time,
          SUM(tokens_used) as total_tokens,
          SUM(cost) as total_cost
        FROM external_api_tracking
        WHERE provider = $1
          AND created_at BETWEEN $2 AND $3
        GROUP BY endpoint
        ORDER BY total_calls DESC
      `;

      const result = await this.db.query(query, [provider, startDate, endDate]);

      return result.rows.map((row) => ({
        endpoint: row.endpoint,
        totalCalls: parseInt(row.total_calls, 10),
        successfulCalls: parseInt(row.successful_calls, 10),
        successRate: (parseInt(row.successful_calls, 10) / parseInt(row.total_calls, 10)) * 100,
        avgResponseTime: parseFloat(row.avg_response_time || '0'),
        maxResponseTime: parseInt(row.max_response_time || '0', 10),
        minResponseTime: parseInt(row.min_response_time || '0', 10),
        p95ResponseTime: parseFloat(row.p95_response_time || '0'),
        totalTokens: parseInt(row.total_tokens || '0', 10),
        totalCost: parseFloat(row.total_cost || '0'),
      }));
    } catch (error) {
      logger.error('Failed to get external API stats', {
        error: error instanceof Error ? error.message : 'Unknown error',
        provider,
      });
      throw error;
    }
  }

  /**
   * Get MCP tool performance statistics
   */
  async getMCPToolStats(startDate: Date, endDate: Date): Promise<any> {
    try {
      const query = `
        SELECT
          tool_name,
          COUNT(*) as total_calls,
          SUM(CASE WHEN success = true THEN 1 ELSE 0 END) as successful_calls,
          AVG(duration_ms) as avg_duration,
          MAX(duration_ms) as max_duration,
          MIN(duration_ms) as min_duration,
          PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY duration_ms) as p95_duration
        FROM mcp_tool_tracking
        WHERE created_at BETWEEN $1 AND $2
        GROUP BY tool_name
        ORDER BY total_calls DESC
      `;

      const result = await this.db.query(query, [startDate, endDate]);

      return result.rows.map((row) => ({
        toolName: row.tool_name,
        totalCalls: parseInt(row.total_calls, 10),
        successfulCalls: parseInt(row.successful_calls, 10),
        successRate: (parseInt(row.successful_calls, 10) / parseInt(row.total_calls, 10)) * 100,
        avgDuration: parseFloat(row.avg_duration || '0'),
        maxDuration: parseInt(row.max_duration || '0', 10),
        minDuration: parseInt(row.min_duration || '0', 10),
        p95Duration: parseFloat(row.p95_duration || '0'),
      }));
    } catch (error) {
      logger.error('Failed to get MCP tool stats', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Get API endpoint performance statistics
   */
  async getAPIEndpointStats(startDate: Date, endDate: Date): Promise<any> {
    try {
      const query = `
        SELECT
          endpoint,
          method,
          COUNT(*) as total_requests,
          AVG(response_time_ms) as avg_response_time,
          PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY response_time_ms) as p95_response_time,
          PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY response_time_ms) as p99_response_time,
          SUM(CASE WHEN status_code >= 500 THEN 1 ELSE 0 END) as server_errors,
          SUM(CASE WHEN status_code >= 400 AND status_code < 500 THEN 1 ELSE 0 END) as client_errors
        FROM api_metrics
        WHERE created_at BETWEEN $1 AND $2
        GROUP BY endpoint, method
        ORDER BY total_requests DESC
      `;

      const result = await this.db.query(query, [startDate, endDate]);

      return result.rows.map((row) => ({
        endpoint: row.endpoint,
        method: row.method,
        totalRequests: parseInt(row.total_requests, 10),
        avgResponseTime: parseFloat(row.avg_response_time || '0'),
        p95ResponseTime: parseFloat(row.p95_response_time || '0'),
        p99ResponseTime: parseFloat(row.p99_response_time || '0'),
        serverErrors: parseInt(row.server_errors || '0', 10),
        clientErrors: parseInt(row.client_errors || '0', 10),
        errorRate:
          (parseInt(row.server_errors || '0', 10) / parseInt(row.total_requests, 10)) * 100,
      }));
    } catch (error) {
      logger.error('Failed to get API endpoint stats', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Get slow API calls (response time > threshold)
   */
  async getSlowAPICalls(thresholdMs: number, limit: number = 100): Promise<any[]> {
    try {
      const query = `
        SELECT
          endpoint,
          method,
          status_code,
          response_time_ms,
          user_id,
          created_at
        FROM api_metrics
        WHERE response_time_ms > $1
        ORDER BY response_time_ms DESC
        LIMIT $2
      `;

      const result = await this.db.query(query, [thresholdMs, limit]);
      return result.rows;
    } catch (error) {
      logger.error('Failed to get slow API calls', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Get recent errors
   */
  async getRecentErrors(limit: number = 100): Promise<any[]> {
    try {
      const query = `
        SELECT
          endpoint,
          method,
          status_code,
          error_message,
          response_time_ms,
          created_at
        FROM api_metrics
        WHERE status_code >= 500
        ORDER BY created_at DESC
        LIMIT $1
      `;

      const result = await this.db.query(query, [limit]);
      return result.rows;
    } catch (error) {
      logger.error('Failed to get recent errors', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Calculate database connection pool stats
   * This would integrate with the actual pool stats
   */
  async getDatabasePoolStats(): Promise<any> {
    const pool = this.db.getPool();
    return {
      totalCount: pool.totalCount,
      idleCount: pool.idleCount,
      waitingCount: pool.waitingCount,
    };
  }

  /**
   * Delete old telemetry data (data retention)
   */
  async deleteOldTelemetryData(daysToRetain: number): Promise<void> {
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      // Delete old API metrics
      await client.query(
        `DELETE FROM api_metrics WHERE created_at < NOW() - INTERVAL '${daysToRetain} days'`
      );

      // Delete old external API tracking
      await client.query(
        `DELETE FROM external_api_tracking WHERE created_at < NOW() - INTERVAL '${daysToRetain} days'`
      );

      // Delete old MCP tool tracking
      await client.query(
        `DELETE FROM mcp_tool_tracking WHERE created_at < NOW() - INTERVAL '${daysToRetain} days'`
      );

      await client.query('COMMIT');

      logger.info('Old telemetry data deleted', { daysToRetain });
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Failed to delete old telemetry data', {
        error: error instanceof Error ? error.message : 'Unknown error',
        daysToRetain,
      });
      throw error;
    } finally {
      client.release();
    }
  }
}

export default new TelemetryService();
