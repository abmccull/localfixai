import etlService from '../services/etlService';
import logger from '../utils/logger';

/**
 * Event Processor Job
 *
 * Reads unprocessed events from analytics_event_stream and processes them:
 * - Extracts data into OLTP tables (leads, contact_attempts, appointments, jobs)
 * - Marks events as processed
 * - Handles errors gracefully (doesn't fail entire batch for one bad event)
 *
 * This job is idempotent and can be safely re-run.
 */

interface ProcessEventsOptions {
  batchSize?: number;
  maxBatches?: number;
}

/**
 * Process events in batches until all are processed or max batches reached
 */
export async function processEvents(options: ProcessEventsOptions = {}): Promise<void> {
  const { batchSize = 100, maxBatches = 10 } = options;

  logger.info('Starting event processor job', { batchSize, maxBatches });

  let totalProcessed = 0;
  let totalErrors = 0;
  let batchCount = 0;
  const startTime = Date.now();

  try {
    while (batchCount < maxBatches) {
      logger.info(`Processing batch ${batchCount + 1}/${maxBatches}`);

      const results = await etlService.processEvents(batchSize);

      if (results.length === 0) {
        logger.info('No more events to process');
        break;
      }

      const successful = results.filter(r => r.success).length;
      const failed = results.filter(r => !r.success).length;

      totalProcessed += successful;
      totalErrors += failed;
      batchCount++;

      logger.info(`Batch ${batchCount} completed`, {
        processed: successful,
        errors: failed,
        totalProcessed,
        totalErrors,
      });

      // If we processed fewer events than batch size, we're done
      if (results.length < batchSize) {
        logger.info('Processed all available events');
        break;
      }
    }

    const duration = Date.now() - startTime;
    logger.info('Event processor job completed', {
      totalProcessed,
      totalErrors,
      batches: batchCount,
      duration: `${duration}ms`,
    });
  } catch (error) {
    logger.error('Event processor job failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      totalProcessed,
      totalErrors,
    });
    throw error;
  }
}

/**
 * Run event processor job (if called directly)
 */
if (require.main === module) {
  processEvents()
    .then(() => {
      logger.info('Event processor job finished successfully');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Event processor job failed', { error });
      process.exit(1);
    });
}
