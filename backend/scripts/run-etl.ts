#!/usr/bin/env ts-node

/**
 * ETL Pipeline CLI Runner
 *
 * Orchestrates the full ETL pipeline or individual jobs.
 *
 * Usage:
 *   npm run etl                          # Run full pipeline
 *   npm run etl -- --job=process-events  # Run specific job
 *   npm run etl -- --job=aggregate --date=2025-10-28  # Aggregate for specific date
 *   npm run etl -- --help                # Show help
 *
 * Available Jobs:
 *   - process-events: Process raw events from analytics_event_stream
 *   - qualify-leads: Apply qualification rules to leads
 *   - attribute-leads: Resolve lead attribution
 *   - aggregate: Aggregate metrics into fact tables
 *   - refresh-views: Refresh materialized views
 *   - full: Run complete ETL pipeline (default)
 *
 * Options:
 *   --job=<job-name>        Specify job to run (default: full)
 *   --date=<YYYY-MM-DD>     Target date for aggregation (default: today)
 *   --days-back=<N>         Aggregate N days back from target date
 *   --batch-size=<N>        Batch size for processing (default: 100)
 *   --max-batches=<N>       Maximum number of batches to process (default: 10)
 *   --help                  Show this help message
 */

import { processEvents } from '../src/jobs/processEvents';
import { qualifyLeads } from '../src/jobs/qualifyLeads';
import { attributeLeads } from '../src/jobs/attributeLeads';
import { aggregateMetrics } from '../src/jobs/aggregateMetrics';
import { refreshViews } from '../src/jobs/refreshViews';
import etlService from '../src/services/etlService';
import logger from '../src/utils/logger';

interface CLIOptions {
  job: string;
  date?: Date;
  daysBack?: number;
  batchSize?: number;
  maxBatches?: number;
  help?: boolean;
}

/**
 * Parse command line arguments
 */
function parseArguments(): CLIOptions {
  const args = process.argv.slice(2);
  const options: CLIOptions = {
    job: 'full',
  };

  args.forEach(arg => {
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg.startsWith('--job=')) {
      options.job = arg.split('=')[1];
    } else if (arg.startsWith('--date=')) {
      const dateStr = arg.split('=')[1];
      options.date = new Date(dateStr);
    } else if (arg.startsWith('--days-back=')) {
      options.daysBack = parseInt(arg.split('=')[1], 10);
    } else if (arg.startsWith('--batch-size=')) {
      options.batchSize = parseInt(arg.split('=')[1], 10);
    } else if (arg.startsWith('--max-batches=')) {
      options.maxBatches = parseInt(arg.split('=')[1], 10);
    }
  });

  return options;
}

/**
 * Show help message
 */
function showHelp(): void {
  console.log(`
ETL Pipeline CLI Runner

Usage:
  npm run etl                          # Run full pipeline
  npm run etl -- --job=process-events  # Run specific job
  npm run etl -- --job=aggregate --date=2025-10-28  # Aggregate for specific date
  npm run etl -- --help                # Show help

Available Jobs:
  - process-events: Process raw events from analytics_event_stream
  - qualify-leads: Apply qualification rules to leads
  - attribute-leads: Resolve lead attribution
  - aggregate: Aggregate metrics into fact tables
  - refresh-views: Refresh materialized views
  - full: Run complete ETL pipeline (default)

Options:
  --job=<job-name>        Specify job to run (default: full)
  --date=<YYYY-MM-DD>     Target date for aggregation (default: today)
  --days-back=<N>         Aggregate N days back from target date
  --batch-size=<N>        Batch size for processing (default: 100)
  --max-batches=<N>       Maximum number of batches to process (default: 10)
  --help                  Show this help message

Examples:
  # Run full ETL pipeline
  npm run etl

  # Process events only
  npm run etl -- --job=process-events

  # Qualify leads with custom batch size
  npm run etl -- --job=qualify-leads --batch-size=500

  # Aggregate metrics for last 7 days
  npm run etl -- --job=aggregate --days-back=7

  # Aggregate for specific date
  npm run etl -- --job=aggregate --date=2025-10-28

  # Refresh materialized views
  npm run etl -- --job=refresh-views

Cron Setup:
  # Run full ETL pipeline daily at 2 AM
  0 2 * * * cd /path/to/backend && npm run etl >> /path/to/logs/etl.log 2>&1

  # Process events every 15 minutes
  */15 * * * * cd /path/to/backend && npm run etl -- --job=process-events >> /path/to/logs/etl-events.log 2>&1

  # Aggregate yesterday's metrics at 3 AM
  0 3 * * * cd /path/to/backend && npm run etl -- --job=aggregate --days-back=1 >> /path/to/logs/etl-aggregate.log 2>&1

  # Refresh views every hour
  0 * * * * cd /path/to/backend && npm run etl -- --job=refresh-views >> /path/to/logs/etl-views.log 2>&1
`);
}

/**
 * Run specific ETL job
 */
async function runJob(options: CLIOptions): Promise<void> {
  const { job, date, daysBack, batchSize, maxBatches } = options;

  switch (job) {
    case 'process-events':
      logger.info('Running process-events job');
      await processEvents({ batchSize, maxBatches });
      break;

    case 'qualify-leads':
      logger.info('Running qualify-leads job');
      await qualifyLeads({ batchSize, maxBatches });
      break;

    case 'attribute-leads':
      logger.info('Running attribute-leads job');
      await attributeLeads({ batchSize, maxBatches });
      break;

    case 'aggregate':
      logger.info('Running aggregate job');
      await aggregateMetrics({ targetDate: date, daysBack });
      break;

    case 'refresh-views':
      logger.info('Running refresh-views job');
      await refreshViews();
      break;

    case 'full':
      logger.info('Running full ETL pipeline');
      await runFullPipeline(date);
      break;

    default:
      throw new Error(`Unknown job: ${job}. Use --help to see available jobs.`);
  }
}

/**
 * Run full ETL pipeline
 */
async function runFullPipeline(targetDate?: Date): Promise<void> {
  logger.info('========================================');
  logger.info('Starting Full ETL Pipeline');
  logger.info('========================================');

  const startTime = Date.now();

  try {
    const stats = await etlService.runFullETL(targetDate);

    const duration = Math.round((Date.now() - startTime) / 1000);

    logger.info('========================================');
    logger.info('ETL Pipeline Completed Successfully');
    logger.info('========================================');
    logger.info('Statistics:', {
      eventsProcessed: stats.eventsProcessed,
      leadsQualified: stats.leadsQualified,
      leadsSpam: stats.leadsSpam,
      errors: stats.errors,
      totalDuration: `${duration}s`,
    });
    logger.info('========================================');

    // Print summary table
    console.log('\n📊 ETL Pipeline Summary:');
    console.log('┌─────────────────────────┬──────────┐');
    console.log('│ Metric                  │ Count    │');
    console.log('├─────────────────────────┼──────────┤');
    console.log(`│ Events Processed        │ ${stats.eventsProcessed.toString().padStart(8)} │`);
    console.log(`│ Leads Qualified         │ ${stats.leadsQualified.toString().padStart(8)} │`);
    console.log(`│ Leads Spam              │ ${stats.leadsSpam.toString().padStart(8)} │`);
    console.log(`│ Errors                  │ ${stats.errors.toString().padStart(8)} │`);
    console.log('└─────────────────────────┴──────────┘');
    console.log(`⏱️  Total Duration: ${duration}s\n`);
  } catch (error) {
    const duration = Math.round((Date.now() - startTime) / 1000);
    logger.error('========================================');
    logger.error('ETL Pipeline Failed');
    logger.error('========================================');
    logger.error('Error:', error);
    logger.error('Duration before failure:', `${duration}s`);
    logger.error('========================================');
    throw error;
  }
}

/**
 * Main entry point
 */
async function main(): Promise<void> {
  const options = parseArguments();

  if (options.help) {
    showHelp();
    process.exit(0);
  }

  logger.info('ETL CLI Runner started', { options });

  try {
    await runJob(options);
    logger.info('ETL job completed successfully');
    process.exit(0);
  } catch (error) {
    logger.error('ETL job failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });
    process.exit(1);
  }
}

// Run main function
main();
