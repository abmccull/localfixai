import pool from '../config/database';
import redisClient from '../config/redis';
import logger from '../utils/logger';

interface DateRange {
  from_date?: string;
  to_date?: string;
}

interface ScorecardMetrics {
  booked_job_revenue: number;
  cpbj: number;
  lead_to_booked_pct: number;
  speed_to_lead_p50: number;
  contact_rate: number;
  win_rate: number;
}

interface FunnelMetrics {
  qualified_leads: number;
  contacted_leads: number;
  booked_count: number;
  won_jobs: number;
  qualified_to_contacted_rate: number;
  contacted_to_booked_rate: number;
  booked_to_won_rate: number;
  overall_conversion_rate: number;
}

interface SourceMetrics {
  channel: string;
  campaign: string | null;
  cpql: number;
  cpbj: number;
  revenue: number;
  jobs_won: number;
  trend: number;
}

interface ExceptionItem {
  type: 'slow_response' | 'win_rate_drop' | 'high_spam';
  severity: 'critical' | 'high' | 'medium';
  message: string;
  count: number;
  metadata?: Record<string, any>;
}

interface SpeedToLeadBin {
  bin_label: string;
  min_minutes: number;
  max_minutes: number | null;
  count: number;
  percentage: number;
}

class AnalyticsService {
  private readonly CACHE_TTL_SECONDS = 90; // 90 seconds cache

  /**
   * Generate cache key for Redis
   */
  private getCacheKey(endpoint: string, accountId: string, params?: Record<string, any>): string {
    const paramsStr = params ? JSON.stringify(params) : '';
    return `analytics:${endpoint}:${accountId}:${paramsStr}`;
  }

  /**
   * Get date range filter SQL
   */
  private getDateRangeFilter(dateRange: DateRange, dateColumn: string = 'date_actual'): { sql: string; params: any[] } {
    const conditions: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (dateRange.from_date) {
      conditions.push(`${dateColumn} >= $${paramIndex}`);
      params.push(dateRange.from_date);
      paramIndex++;
    }

    if (dateRange.to_date) {
      conditions.push(`${dateColumn} <= $${paramIndex}`);
      params.push(dateRange.to_date);
      paramIndex++;
    }

    return {
      sql: conditions.length > 0 ? conditions.join(' AND ') : '',
      params,
    };
  }

  /**
   * GET /v1/analytics/scorecard
   * Returns 6 key metrics for the dashboard scorecard
   */
  async getScorecard(accountId: string, dateRange: DateRange): Promise<ScorecardMetrics> {
    const cacheKey = this.getCacheKey('scorecard', accountId, dateRange);

    try {
      // Check cache first
      const cached = await redisClient.getJson<ScorecardMetrics>(cacheKey);
      if (cached) {
        logger.debug('Scorecard cache hit', { accountId });
        return cached;
      }

      // Build query with date range
      const dateFilter = this.getDateRangeFilter(dateRange);
      const dateCondition = dateFilter.sql ? `AND ${dateFilter.sql}` : '';

      const query = `
        SELECT
          -- Booked Job Revenue
          COALESCE(SUM(fj.total_revenue), 0) AS booked_job_revenue,

          -- Cost Per Booked Job (CPBJ)
          CASE
            WHEN SUM(fa.appointments_booked) > 0 THEN
              ROUND(SUM(fat.attributed_cost) / SUM(fa.appointments_booked), 2)
            ELSE 0
          END AS cpbj,

          -- Lead to Booked Percentage
          CASE
            WHEN SUM(fl.leads_submitted) > 0 THEN
              ROUND((SUM(fa.appointments_booked)::DECIMAL / SUM(fl.leads_submitted)) * 100, 2)
            ELSE 0
          END AS lead_to_booked_pct,

          -- Speed to Lead P50 (Median)
          COALESCE(AVG(fc.speed_to_lead_p50), 0) AS speed_to_lead_p50,

          -- Contact Rate
          CASE
            WHEN SUM(fl.leads_qualified) > 0 THEN
              ROUND((SUM(fc.leads_responded)::DECIMAL / SUM(fl.leads_qualified)) * 100, 2)
            ELSE 0
          END AS contact_rate,

          -- Win Rate
          CASE
            WHEN SUM(fa.appointments_booked) > 0 THEN
              ROUND((SUM(fj.jobs_won)::DECIMAL / SUM(fa.appointments_booked)) * 100, 2)
            ELSE 0
          END AS win_rate

        FROM dim_account da
        INNER JOIN dim_date dd ON true
        LEFT JOIN f_leads_daily fl ON fl.account_key = da.account_key AND fl.date_key = dd.date_key
        LEFT JOIN f_contact_daily fc ON fc.account_key = da.account_key AND fc.date_key = dd.date_key
        LEFT JOIN f_appointments_daily fa ON fa.account_key = da.account_key AND fa.date_key = dd.date_key
        LEFT JOIN f_jobs_daily fj ON fj.account_key = da.account_key AND fj.date_key = dd.date_key
        LEFT JOIN f_attribution fat ON fat.account_key = da.account_key AND fat.date_key = dd.date_key
        WHERE da.account_id = $1
          AND da.is_active = true
          ${dateCondition}
      `;

      const params = [accountId, ...dateFilter.params];
      const result = await pool.query(query, params);

      const metrics: ScorecardMetrics = result.rows[0] || {
        booked_job_revenue: 0,
        cpbj: 0,
        lead_to_booked_pct: 0,
        speed_to_lead_p50: 0,
        contact_rate: 0,
        win_rate: 0,
      };

      // Cache the result
      await redisClient.setJson(cacheKey, metrics, this.CACHE_TTL_SECONDS);

      logger.info('Scorecard metrics retrieved', { accountId, metrics });
      return metrics;
    } catch (error) {
      logger.error('Error fetching scorecard metrics', { accountId, error });
      throw error;
    }
  }

  /**
   * GET /v1/analytics/funnel
   * Returns funnel metrics with conversion rates
   */
  async getFunnel(
    accountId: string,
    dateRange: DateRange,
    groupBy?: 'day' | 'geo' | 'service'
  ): Promise<FunnelMetrics | FunnelMetrics[]> {
    const cacheKey = this.getCacheKey('funnel', accountId, { ...dateRange, groupBy });

    try {
      // Check cache first
      const cached = await redisClient.getJson<FunnelMetrics | FunnelMetrics[]>(cacheKey);
      if (cached) {
        logger.debug('Funnel cache hit', { accountId, groupBy });
        return cached;
      }

      // Use materialized view for better performance
      const dateFilter = this.getDateRangeFilter(dateRange);
      const dateCondition = dateFilter.sql ? `AND ${dateFilter.sql}` : '';

      let query = '';
      let groupByClause = '';
      let selectFields = '';

      if (groupBy === 'day') {
        selectFields = 'date_actual,';
        groupByClause = 'GROUP BY date_actual ORDER BY date_actual';
      } else if (groupBy === 'geo') {
        selectFields = 'dg.state, dg.metro_area,';
        groupByClause = 'GROUP BY dg.state, dg.metro_area ORDER BY qualified_leads DESC';
      } else if (groupBy === 'service') {
        selectFields = 'ds.service_category, ds.service_display_name,';
        groupByClause = 'GROUP BY ds.service_category, ds.service_display_name ORDER BY qualified_leads DESC';
      }

      query = `
        SELECT
          ${selectFields}
          COALESCE(SUM(leads_qualified), 0) AS qualified_leads,
          COALESCE(SUM(leads_contacted), 0) AS contacted_leads,
          COALESCE(SUM(appointments_booked), 0) AS booked_count,
          COALESCE(SUM(jobs_won), 0) AS won_jobs,

          -- Conversion Rates
          CASE
            WHEN SUM(leads_qualified) > 0 THEN
              ROUND((SUM(leads_contacted)::DECIMAL / SUM(leads_qualified)) * 100, 2)
            ELSE 0
          END AS qualified_to_contacted_rate,

          CASE
            WHEN SUM(leads_contacted) > 0 THEN
              ROUND((SUM(appointments_booked)::DECIMAL / SUM(leads_contacted)) * 100, 2)
            ELSE 0
          END AS contacted_to_booked_rate,

          CASE
            WHEN SUM(appointments_booked) > 0 THEN
              ROUND((SUM(jobs_won)::DECIMAL / SUM(appointments_booked)) * 100, 2)
            ELSE 0
          END AS booked_to_won_rate,

          CASE
            WHEN SUM(leads_qualified) > 0 THEN
              ROUND((SUM(jobs_won)::DECIMAL / SUM(leads_qualified)) * 100, 2)
            ELSE 0
          END AS overall_conversion_rate

        FROM mv_funnel_by_day_account mf
        ${groupBy === 'geo' ? 'LEFT JOIN dim_geo dg ON mf.account_id = dg.zip_code' : ''}
        ${groupBy === 'service' ? 'LEFT JOIN dim_service ds ON true' : ''}
        WHERE mf.account_id = $1
          ${dateCondition}
        ${groupByClause}
      `;

      const params = [accountId, ...dateFilter.params];
      const result = await pool.query(query, params);

      let metrics: FunnelMetrics | FunnelMetrics[];

      if (groupBy) {
        metrics = result.rows;
      } else {
        // Aggregate all results
        const aggregated = result.rows.reduce(
          (acc, row) => {
            acc.qualified_leads += parseInt(row.qualified_leads, 10) || 0;
            acc.contacted_leads += parseInt(row.contacted_leads, 10) || 0;
            acc.booked_count += parseInt(row.booked_count, 10) || 0;
            acc.won_jobs += parseInt(row.won_jobs, 10) || 0;
            return acc;
          },
          {
            qualified_leads: 0,
            contacted_leads: 0,
            booked_count: 0,
            won_jobs: 0,
            qualified_to_contacted_rate: 0,
            contacted_to_booked_rate: 0,
            booked_to_won_rate: 0,
            overall_conversion_rate: 0,
          }
        );

        // Calculate aggregated conversion rates
        aggregated.qualified_to_contacted_rate =
          aggregated.qualified_leads > 0
            ? parseFloat(((aggregated.contacted_leads / aggregated.qualified_leads) * 100).toFixed(2))
            : 0;

        aggregated.contacted_to_booked_rate =
          aggregated.contacted_leads > 0
            ? parseFloat(((aggregated.booked_count / aggregated.contacted_leads) * 100).toFixed(2))
            : 0;

        aggregated.booked_to_won_rate =
          aggregated.booked_count > 0
            ? parseFloat(((aggregated.won_jobs / aggregated.booked_count) * 100).toFixed(2))
            : 0;

        aggregated.overall_conversion_rate =
          aggregated.qualified_leads > 0
            ? parseFloat(((aggregated.won_jobs / aggregated.qualified_leads) * 100).toFixed(2))
            : 0;

        metrics = aggregated;
      }

      // Cache the result
      await redisClient.setJson(cacheKey, metrics, this.CACHE_TTL_SECONDS);

      logger.info('Funnel metrics retrieved', { accountId, groupBy, recordCount: Array.isArray(metrics) ? metrics.length : 1 });
      return metrics;
    } catch (error) {
      logger.error('Error fetching funnel metrics', { accountId, groupBy, error });
      throw error;
    }
  }

  /**
   * GET /v1/analytics/sources
   * Returns metrics by channel/campaign with trends
   */
  async getSources(accountId: string, dateRange: DateRange): Promise<SourceMetrics[]> {
    const cacheKey = this.getCacheKey('sources', accountId, dateRange);

    try {
      // Check cache first
      const cached = await redisClient.getJson<SourceMetrics[]>(cacheKey);
      if (cached) {
        logger.debug('Sources cache hit', { accountId });
        return cached;
      }

      // Use materialized view for unit economics
      const dateFilter = this.getDateRangeFilter(dateRange);
      const dateCondition = dateFilter.sql ? `AND ${dateFilter.sql}` : '';

      const query = `
        WITH current_period AS (
          SELECT
            channel_name,
            campaign_name,
            COALESCE(AVG(cpql), 0) AS cpql,
            COALESCE(AVG(cpbj), 0) AS cpbj,
            COALESCE(SUM(total_revenue), 0) AS revenue,
            COALESCE(SUM(jobs_won), 0) AS jobs_won
          FROM mv_unit_economics_by_source
          WHERE account_id = $1
            ${dateCondition}
          GROUP BY channel_name, campaign_name
        ),
        previous_period AS (
          SELECT
            channel_name,
            campaign_name,
            COALESCE(SUM(total_revenue), 0) AS prev_revenue
          FROM mv_unit_economics_by_source
          WHERE account_id = $1
            AND date_actual < $2
            AND date_actual >= ($2::DATE - INTERVAL '30 days')
          GROUP BY channel_name, campaign_name
        )
        SELECT
          cp.channel_name AS channel,
          cp.campaign_name AS campaign,
          cp.cpql,
          cp.cpbj,
          cp.revenue,
          cp.jobs_won,
          CASE
            WHEN pp.prev_revenue > 0 THEN
              ROUND(((cp.revenue - pp.prev_revenue) / pp.prev_revenue) * 100, 2)
            ELSE 0
          END AS trend
        FROM current_period cp
        LEFT JOIN previous_period pp ON cp.channel_name = pp.channel_name
          AND cp.campaign_name = pp.campaign_name
        ORDER BY cp.revenue DESC
        LIMIT 50
      `;

      const params = [accountId, dateRange.from_date || new Date().toISOString().split('T')[0], ...dateFilter.params.slice(1)];
      const result = await pool.query(query, params);

      const metrics: SourceMetrics[] = result.rows.map((row) => ({
        channel: row.channel,
        campaign: row.campaign,
        cpql: parseFloat(row.cpql) || 0,
        cpbj: parseFloat(row.cpbj) || 0,
        revenue: parseFloat(row.revenue) || 0,
        jobs_won: parseInt(row.jobs_won, 10) || 0,
        trend: parseFloat(row.trend) || 0,
      }));

      // Cache the result
      await redisClient.setJson(cacheKey, metrics, this.CACHE_TTL_SECONDS);

      logger.info('Source metrics retrieved', { accountId, sourceCount: metrics.length });
      return metrics;
    } catch (error) {
      logger.error('Error fetching source metrics', { accountId, error });
      throw error;
    }
  }

  /**
   * GET /v1/analytics/exceptions
   * Returns actionable items requiring attention
   */
  async getExceptions(accountId: string): Promise<ExceptionItem[]> {
    const cacheKey = this.getCacheKey('exceptions', accountId);

    try {
      // Check cache first (shorter TTL for exceptions)
      const cached = await redisClient.getJson<ExceptionItem[]>(cacheKey);
      if (cached) {
        logger.debug('Exceptions cache hit', { accountId });
        return cached;
      }

      const exceptions: ExceptionItem[] = [];

      // 1. Leads > 15 min without contact (from OLTP, not warehouse)
      const slowResponseQuery = `
        SELECT COUNT(*) AS count
        FROM lead l
        INNER JOIN provider_org po ON l.selected_provider = po.id
        WHERE po.id = $1
          AND l.status = 'New'
          AND l.created_at < NOW() - INTERVAL '15 minutes'
          AND NOT EXISTS (
            SELECT 1 FROM appointment a
            WHERE a.lead_id = l.id
          )
      `;

      const slowResponseResult = await pool.query(slowResponseQuery, [accountId]);
      const slowResponseCount = parseInt(slowResponseResult.rows[0]?.count, 10) || 0;

      if (slowResponseCount > 0) {
        exceptions.push({
          type: 'slow_response',
          severity: slowResponseCount > 5 ? 'critical' : 'high',
          message: `${slowResponseCount} leads waiting over 15 minutes for contact`,
          count: slowResponseCount,
          metadata: {
            threshold_minutes: 15,
          },
        });
      }

      // 2. Win rate drop (compare last 7 days to previous 7 days)
      const winRateQuery = `
        WITH current_week AS (
          SELECT
            CASE
              WHEN SUM(appointments_booked) > 0 THEN
                ROUND((SUM(jobs_won)::DECIMAL / SUM(appointments_booked)) * 100, 2)
              ELSE 0
            END AS win_rate
          FROM mv_funnel_by_day_account
          WHERE account_id = $1
            AND date_actual >= CURRENT_DATE - INTERVAL '7 days'
        ),
        previous_week AS (
          SELECT
            CASE
              WHEN SUM(appointments_booked) > 0 THEN
                ROUND((SUM(jobs_won)::DECIMAL / SUM(appointments_booked)) * 100, 2)
              ELSE 0
            END AS win_rate
          FROM mv_funnel_by_day_account
          WHERE account_id = $1
            AND date_actual >= CURRENT_DATE - INTERVAL '14 days'
            AND date_actual < CURRENT_DATE - INTERVAL '7 days'
        )
        SELECT
          cw.win_rate AS current_win_rate,
          pw.win_rate AS previous_win_rate,
          (cw.win_rate - pw.win_rate) AS win_rate_change
        FROM current_week cw, previous_week pw
      `;

      const winRateResult = await pool.query(winRateQuery, [accountId]);
      const winRateData = winRateResult.rows[0];

      if (winRateData && winRateData.win_rate_change < -10) {
        exceptions.push({
          type: 'win_rate_drop',
          severity: winRateData.win_rate_change < -20 ? 'critical' : 'high',
          message: `Win rate dropped by ${Math.abs(winRateData.win_rate_change).toFixed(1)}% compared to previous week`,
          count: 1,
          metadata: {
            current_win_rate: parseFloat(winRateData.current_win_rate) || 0,
            previous_win_rate: parseFloat(winRateData.previous_win_rate) || 0,
            change_pct: parseFloat(winRateData.win_rate_change) || 0,
          },
        });
      }

      // 3. High spam rate (> 20% in last 7 days)
      const spamRateQuery = `
        SELECT
          COALESCE(SUM(leads_spam), 0) AS spam_count,
          COALESCE(SUM(leads_submitted), 0) AS total_count,
          CASE
            WHEN SUM(leads_submitted) > 0 THEN
              ROUND((SUM(leads_spam)::DECIMAL / SUM(leads_submitted)) * 100, 2)
            ELSE 0
          END AS spam_rate
        FROM f_leads_daily fl
        INNER JOIN dim_account da ON fl.account_key = da.account_key
        INNER JOIN dim_date dd ON fl.date_key = dd.date_key
        WHERE da.account_id = $1
          AND dd.date_actual >= CURRENT_DATE - INTERVAL '7 days'
      `;

      const spamRateResult = await pool.query(spamRateQuery, [accountId]);
      const spamRateData = spamRateResult.rows[0];

      if (spamRateData && parseFloat(spamRateData.spam_rate) > 20) {
        exceptions.push({
          type: 'high_spam',
          severity: parseFloat(spamRateData.spam_rate) > 40 ? 'critical' : 'medium',
          message: `${spamRateData.spam_rate}% spam rate in last 7 days`,
          count: parseInt(spamRateData.spam_count, 10) || 0,
          metadata: {
            spam_count: parseInt(spamRateData.spam_count, 10) || 0,
            total_count: parseInt(spamRateData.total_count, 10) || 0,
            spam_rate: parseFloat(spamRateData.spam_rate) || 0,
          },
        });
      }

      // Cache the result (shorter TTL - 60 seconds for exceptions)
      await redisClient.setJson(cacheKey, exceptions, 60);

      logger.info('Exceptions retrieved', { accountId, exceptionCount: exceptions.length });
      return exceptions;
    } catch (error) {
      logger.error('Error fetching exceptions', { accountId, error });
      throw error;
    }
  }

  /**
   * GET /v1/analytics/distribution/speed-to-lead
   * Returns histogram of speed-to-lead distribution
   */
  async getSpeedToLeadDistribution(accountId: string, dateRange: DateRange): Promise<SpeedToLeadBin[]> {
    const cacheKey = this.getCacheKey('speed-to-lead-dist', accountId, dateRange);

    try {
      // Check cache first
      const cached = await redisClient.getJson<SpeedToLeadBin[]>(cacheKey);
      if (cached) {
        logger.debug('Speed-to-lead distribution cache hit', { accountId });
        return cached;
      }

      // Define bins: 0-2, 2-5, 5-10, 10-15, 15-30, 30-60, 60+
      const query = `
        WITH lead_responses AS (
          SELECT
            fc.speed_to_lead_avg,
            fc.first_contact_attempts
          FROM f_contact_daily fc
          INNER JOIN dim_account da ON fc.account_key = da.account_key
          INNER JOIN dim_date dd ON fc.date_key = dd.date_key
          WHERE da.account_id = $1
            AND fc.first_contact_attempts > 0
            ${dateRange.from_date ? 'AND dd.date_actual >= $2' : ''}
            ${dateRange.to_date ? `AND dd.date_actual <= $${dateRange.from_date ? 3 : 2}` : ''}
        ),
        binned_data AS (
          SELECT
            CASE
              WHEN speed_to_lead_avg <= 2 THEN '0-2 min'
              WHEN speed_to_lead_avg <= 5 THEN '2-5 min'
              WHEN speed_to_lead_avg <= 10 THEN '5-10 min'
              WHEN speed_to_lead_avg <= 15 THEN '10-15 min'
              WHEN speed_to_lead_avg <= 30 THEN '15-30 min'
              WHEN speed_to_lead_avg <= 60 THEN '30-60 min'
              ELSE '60+ min'
            END AS bin_label,
            CASE
              WHEN speed_to_lead_avg <= 2 THEN 0
              WHEN speed_to_lead_avg <= 5 THEN 2
              WHEN speed_to_lead_avg <= 10 THEN 5
              WHEN speed_to_lead_avg <= 15 THEN 10
              WHEN speed_to_lead_avg <= 30 THEN 15
              WHEN speed_to_lead_avg <= 60 THEN 30
              ELSE 60
            END AS min_minutes,
            CASE
              WHEN speed_to_lead_avg <= 2 THEN 2
              WHEN speed_to_lead_avg <= 5 THEN 5
              WHEN speed_to_lead_avg <= 10 THEN 10
              WHEN speed_to_lead_avg <= 15 THEN 15
              WHEN speed_to_lead_avg <= 30 THEN 30
              WHEN speed_to_lead_avg <= 60 THEN 60
              ELSE NULL
            END AS max_minutes,
            first_contact_attempts AS count
          FROM lead_responses
        ),
        total_count AS (
          SELECT SUM(count) AS total FROM binned_data
        )
        SELECT
          bd.bin_label,
          bd.min_minutes,
          bd.max_minutes,
          SUM(bd.count)::INT AS count,
          ROUND((SUM(bd.count)::DECIMAL / tc.total) * 100, 2) AS percentage
        FROM binned_data bd, total_count tc
        GROUP BY bd.bin_label, bd.min_minutes, bd.max_minutes, tc.total
        ORDER BY bd.min_minutes
      `;

      const params: any[] = [accountId];
      if (dateRange.from_date) params.push(dateRange.from_date);
      if (dateRange.to_date) params.push(dateRange.to_date);

      const result = await pool.query(query, params);

      const distribution: SpeedToLeadBin[] = result.rows.map((row) => ({
        bin_label: row.bin_label,
        min_minutes: parseInt(row.min_minutes, 10),
        max_minutes: row.max_minutes ? parseInt(row.max_minutes, 10) : null,
        count: parseInt(row.count, 10) || 0,
        percentage: parseFloat(row.percentage) || 0,
      }));

      // Cache the result
      await redisClient.setJson(cacheKey, distribution, this.CACHE_TTL_SECONDS);

      logger.info('Speed-to-lead distribution retrieved', { accountId, binCount: distribution.length });
      return distribution;
    } catch (error) {
      logger.error('Error fetching speed-to-lead distribution', { accountId, error });
      throw error;
    }
  }

  /**
   * Clear cache for a specific account
   */
  async clearAccountCache(accountId: string): Promise<void> {
    try {
      const endpoints = ['scorecard', 'funnel', 'sources', 'exceptions', 'speed-to-lead-dist'];

      for (const endpoint of endpoints) {
        const pattern = `analytics:${endpoint}:${accountId}:*`;
        // Note: In production, you'd want to use SCAN instead of KEYS for better performance
        const keys = await redisClient.getClient().keys(pattern);
        if (keys.length > 0) {
          await Promise.all(keys.map((key) => redisClient.del(key)));
        }
      }

      logger.info('Account analytics cache cleared', { accountId });
    } catch (error) {
      logger.error('Error clearing account cache', { accountId, error });
      throw error;
    }
  }
}

export default new AnalyticsService();
