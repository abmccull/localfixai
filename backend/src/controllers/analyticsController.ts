import { Request, Response, NextFunction } from 'express';
import analyticsService from '../services/analyticsService';
import logger from '../utils/logger';
import { ValidationError, ForbiddenError } from '../utils/errors';

export class AnalyticsController {
  /**
   * GET /v1/analytics/scorecard
   * Returns 6 key metrics for dashboard scorecard
   * Query params: account_id, from_date, to_date
   */
  async getScorecard(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { account_id, from_date, to_date } = req.query;

      // Validate account_id
      if (!account_id || typeof account_id !== 'string') {
        throw new ValidationError('account_id query parameter is required');
      }

      // RBAC: Verify user has access to this account
      if (req.user?.providerOrgId && req.user.providerOrgId !== account_id) {
        throw new ForbiddenError('You do not have access to this account');
      }

      // Validate date formats if provided
      if (from_date && typeof from_date === 'string' && !this.isValidDate(from_date)) {
        throw new ValidationError('from_date must be in YYYY-MM-DD format');
      }

      if (to_date && typeof to_date === 'string' && !this.isValidDate(to_date)) {
        throw new ValidationError('to_date must be in YYYY-MM-DD format');
      }

      const metrics = await analyticsService.getScorecard(account_id, {
        from_date: from_date as string | undefined,
        to_date: to_date as string | undefined,
      });

      res.status(200).json({
        status: 'success',
        data: metrics,
      });

      logger.info('Scorecard metrics retrieved', {
        userId: req.user?.userId,
        accountId: account_id,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /v1/analytics/funnel
   * Returns funnel metrics with conversion rates
   * Query params: account_id, from_date, to_date, group_by (day|geo|service)
   */
  async getFunnel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { account_id, from_date, to_date, group_by } = req.query;

      // Validate account_id
      if (!account_id || typeof account_id !== 'string') {
        throw new ValidationError('account_id query parameter is required');
      }

      // RBAC: Verify user has access to this account
      if (req.user?.providerOrgId && req.user.providerOrgId !== account_id) {
        throw new ForbiddenError('You do not have access to this account');
      }

      // Validate group_by if provided
      if (group_by && !['day', 'geo', 'service'].includes(group_by as string)) {
        throw new ValidationError('group_by must be one of: day, geo, service');
      }

      // Validate date formats if provided
      if (from_date && typeof from_date === 'string' && !this.isValidDate(from_date)) {
        throw new ValidationError('from_date must be in YYYY-MM-DD format');
      }

      if (to_date && typeof to_date === 'string' && !this.isValidDate(to_date)) {
        throw new ValidationError('to_date must be in YYYY-MM-DD format');
      }

      const metrics = await analyticsService.getFunnel(
        account_id,
        {
          from_date: from_date as string | undefined,
          to_date: to_date as string | undefined,
        },
        group_by as 'day' | 'geo' | 'service' | undefined
      );

      res.status(200).json({
        status: 'success',
        data: metrics,
      });

      logger.info('Funnel metrics retrieved', {
        userId: req.user?.userId,
        accountId: account_id,
        groupBy: group_by,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /v1/analytics/sources
   * Returns metrics by channel/campaign with trends
   * Query params: account_id, from_date, to_date
   */
  async getSources(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { account_id, from_date, to_date } = req.query;

      // Validate account_id
      if (!account_id || typeof account_id !== 'string') {
        throw new ValidationError('account_id query parameter is required');
      }

      // RBAC: Verify user has access to this account
      if (req.user?.providerOrgId && req.user.providerOrgId !== account_id) {
        throw new ForbiddenError('You do not have access to this account');
      }

      // Validate date formats if provided
      if (from_date && typeof from_date === 'string' && !this.isValidDate(from_date)) {
        throw new ValidationError('from_date must be in YYYY-MM-DD format');
      }

      if (to_date && typeof to_date === 'string' && !this.isValidDate(to_date)) {
        throw new ValidationError('to_date must be in YYYY-MM-DD format');
      }

      const metrics = await analyticsService.getSources(account_id, {
        from_date: from_date as string | undefined,
        to_date: to_date as string | undefined,
      });

      res.status(200).json({
        status: 'success',
        data: metrics,
        pagination: {
          total: metrics.length,
          limit: 50,
        },
      });

      logger.info('Source metrics retrieved', {
        userId: req.user?.userId,
        accountId: account_id,
        sourceCount: metrics.length,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /v1/analytics/exceptions
   * Returns actionable items requiring attention
   * Query params: account_id
   */
  async getExceptions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { account_id } = req.query;

      // Validate account_id
      if (!account_id || typeof account_id !== 'string') {
        throw new ValidationError('account_id query parameter is required');
      }

      // RBAC: Verify user has access to this account
      if (req.user?.providerOrgId && req.user.providerOrgId !== account_id) {
        throw new ForbiddenError('You do not have access to this account');
      }

      const exceptions = await analyticsService.getExceptions(account_id);

      res.status(200).json({
        status: 'success',
        data: exceptions,
        meta: {
          count: exceptions.length,
          critical_count: exceptions.filter((e) => e.severity === 'critical').length,
          high_count: exceptions.filter((e) => e.severity === 'high').length,
          medium_count: exceptions.filter((e) => e.severity === 'medium').length,
        },
      });

      logger.info('Exceptions retrieved', {
        userId: req.user?.userId,
        accountId: account_id,
        exceptionCount: exceptions.length,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /v1/analytics/distribution/speed-to-lead
   * Returns histogram of speed-to-lead distribution
   * Query params: account_id, from_date, to_date
   */
  async getSpeedToLeadDistribution(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { account_id, from_date, to_date } = req.query;

      // Validate account_id
      if (!account_id || typeof account_id !== 'string') {
        throw new ValidationError('account_id query parameter is required');
      }

      // RBAC: Verify user has access to this account
      if (req.user?.providerOrgId && req.user.providerOrgId !== account_id) {
        throw new ForbiddenError('You do not have access to this account');
      }

      // Validate date formats if provided
      if (from_date && typeof from_date === 'string' && !this.isValidDate(from_date)) {
        throw new ValidationError('from_date must be in YYYY-MM-DD format');
      }

      if (to_date && typeof to_date === 'string' && !this.isValidDate(to_date)) {
        throw new ValidationError('to_date must be in YYYY-MM-DD format');
      }

      const distribution = await analyticsService.getSpeedToLeadDistribution(account_id, {
        from_date: from_date as string | undefined,
        to_date: to_date as string | undefined,
      });

      res.status(200).json({
        status: 'success',
        data: distribution,
        meta: {
          total_bins: distribution.length,
          total_count: distribution.reduce((sum, bin) => sum + bin.count, 0),
        },
      });

      logger.info('Speed-to-lead distribution retrieved', {
        userId: req.user?.userId,
        accountId: account_id,
        binCount: distribution.length,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /v1/analytics/cache/clear
   * Clear analytics cache for an account
   * Body: { account_id: string }
   */
  async clearCache(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { account_id } = req.body;

      // Validate account_id
      if (!account_id || typeof account_id !== 'string') {
        throw new ValidationError('account_id is required in request body');
      }

      // RBAC: Verify user has access to this account (only allow admins or owners)
      if (req.user?.providerOrgId && req.user.providerOrgId !== account_id) {
        throw new ForbiddenError('You do not have access to this account');
      }

      // Additional role check - only owners and admins can clear cache
      if (req.user?.role && !['Owner', 'Admin'].includes(req.user.role)) {
        throw new ForbiddenError('Only account owners and admins can clear cache');
      }

      await analyticsService.clearAccountCache(account_id);

      res.status(200).json({
        status: 'success',
        message: 'Analytics cache cleared successfully',
      });

      logger.info('Analytics cache cleared', {
        userId: req.user?.userId,
        accountId: account_id,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Helper method to validate date format (YYYY-MM-DD)
   */
  private isValidDate(dateString: string): boolean {
    const regex = /^\d{4}-\d{2}-\d{2}$/;
    if (!regex.test(dateString)) return false;

    const date = new Date(dateString);
    const timestamp = date.getTime();

    if (typeof timestamp !== 'number' || Number.isNaN(timestamp)) return false;

    return dateString === date.toISOString().split('T')[0];
  }
}

export default new AnalyticsController();
