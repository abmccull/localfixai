import etlService from '../services/etlService';
import logger from '../utils/logger';

/**
 * Materialized View Refresh Job
 *
 * Refreshes pre-computed materialized views for fast dashboard queries:
 * - mv_funnel_by_day_account: Full funnel metrics by day and account
 * - mv_unit_economics_by_source: Unit economics (CPQL, CPBJ, ROAS, ROI) by marketing source
 * - mv_speed_to_lead_distribution: Speed-to-lead distribution with SLA compliance
 *
 * Uses CONCURRENTLY option to allow reads during refresh.
 * This job should be run after metrics aggregation completes.
 */

/**
 * Refresh all materialized views
 */
export async function refreshViews(): Promise<void> {
  logger.info('Starting materialized view refresh job');

  const startTime = Date.now();

  try {
    await etlService.refreshMaterializedViews();

    const duration = Date.now() - startTime;

    logger.info('Materialized view refresh job completed', {
      duration: `${duration}ms`,
      views: [
        'mv_funnel_by_day_account',
        'mv_unit_economics_by_source',
        'mv_speed_to_lead_distribution',
      ],
    });
  } catch (error) {
    logger.error('Materialized view refresh job failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw error;
  }
}

/**
 * Run materialized view refresh job (if called directly)
 */
if (require.main === module) {
  refreshViews()
    .then(() => {
      logger.info('Materialized view refresh job finished successfully');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Materialized view refresh job failed', { error });
      process.exit(1);
    });
}
