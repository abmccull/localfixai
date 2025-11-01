import etlService from '../services/etlService';
import logger from '../utils/logger';

/**
 * Metrics Aggregation Job
 *
 * Computes daily rollups and populates fact tables:
 * - f_leads_daily: Lead counts, qualification rates, spam rates
 * - f_contact_daily: Contact attempts, speed-to-lead metrics
 * - f_appointments_daily: Appointment counts, conversion rates
 * - f_jobs_daily: Job outcomes, revenue, win rates
 * - f_attribution: ROI metrics (CPQL, CPBJ, ROAS)
 *
 * This job is idempotent and can be safely re-run for the same date.
 */

interface AggregateMetricsOptions {
  targetDate?: Date;
  daysBack?: number;
}

/**
 * Aggregate metrics for specified date or date range
 */
export async function aggregateMetrics(options: AggregateMetricsOptions = {}): Promise<void> {
  const { targetDate, daysBack = 0 } = options;

  logger.info('Starting metrics aggregation job', { targetDate, daysBack });

  const startTime = Date.now();
  const dates: Date[] = [];

  if (daysBack > 0) {
    // Aggregate multiple days
    const endDate = targetDate || new Date();
    for (let i = 0; i <= daysBack; i++) {
      const date = new Date(endDate);
      date.setDate(date.getDate() - i);
      dates.push(date);
    }
  } else {
    // Aggregate single day
    dates.push(targetDate || new Date());
  }

  logger.info(`Aggregating metrics for ${dates.length} day(s)`);

  try {
    for (const date of dates) {
      logger.info(`Aggregating metrics for ${date.toISOString().split('T')[0]}`);

      await etlService.aggregateMetrics(date);

      logger.info(`Completed aggregation for ${date.toISOString().split('T')[0]}`);
    }

    const duration = Date.now() - startTime;

    logger.info('Metrics aggregation job completed', {
      daysAggregated: dates.length,
      duration: `${duration}ms`,
    });
  } catch (error) {
    logger.error('Metrics aggregation job failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      daysProcessed: dates.length,
    });
    throw error;
  }
}

/**
 * Run metrics aggregation job (if called directly)
 */
if (require.main === module) {
  // Parse command line arguments
  const args = process.argv.slice(2);
  const options: AggregateMetricsOptions = {};

  // Support --date=YYYY-MM-DD and --days-back=N
  args.forEach(arg => {
    if (arg.startsWith('--date=')) {
      const dateStr = arg.split('=')[1];
      options.targetDate = new Date(dateStr);
    } else if (arg.startsWith('--days-back=')) {
      const daysStr = arg.split('=')[1];
      options.daysBack = parseInt(daysStr, 10);
    }
  });

  aggregateMetrics(options)
    .then(() => {
      logger.info('Metrics aggregation job finished successfully');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Metrics aggregation job failed', { error });
      process.exit(1);
    });
}
