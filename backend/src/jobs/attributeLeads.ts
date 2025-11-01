import etlService from '../services/etlService';
import logger from '../utils/logger';

/**
 * Lead Attribution Job
 *
 * Resolves lead source using last-touch attribution model:
 * - Extracts channel and campaign from event payload or lead metadata
 * - Populates f_attribution table
 * - Updates lead_qualification with UTM parameters
 *
 * This job is idempotent and can be safely re-run.
 */

interface AttributeLeadsOptions {
  batchSize?: number;
  maxBatches?: number;
}

/**
 * Attribute leads in batches until all are attributed or max batches reached
 */
export async function attributeLeads(options: AttributeLeadsOptions = {}): Promise<void> {
  const { batchSize = 100, maxBatches = 10 } = options;

  logger.info('Starting lead attribution job', { batchSize, maxBatches });

  let totalAttributed = 0;
  let batchCount = 0;
  const channelStats: Record<string, number> = {};
  const startTime = Date.now();

  try {
    while (batchCount < maxBatches) {
      logger.info(`Processing batch ${batchCount + 1}/${maxBatches}`);

      const results = await etlService.attributeLeads(batchSize);

      if (results.length === 0) {
        logger.info('No more leads to attribute');
        break;
      }

      totalAttributed += results.length;
      batchCount++;

      // Track channel distribution
      results.forEach(result => {
        const channel = result.channelName || 'unknown';
        channelStats[channel] = (channelStats[channel] || 0) + 1;
      });

      logger.info(`Batch ${batchCount} completed`, {
        attributed: results.length,
        totalAttributed,
        channelBreakdown: channelStats,
      });

      // If we processed fewer leads than batch size, we're done
      if (results.length < batchSize) {
        logger.info('Attributed all available leads');
        break;
      }
    }

    const duration = Date.now() - startTime;

    logger.info('Lead attribution job completed', {
      totalAttributed,
      batches: batchCount,
      channelDistribution: channelStats,
      duration: `${duration}ms`,
    });
  } catch (error) {
    logger.error('Lead attribution job failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      totalAttributed,
      channelStats,
    });
    throw error;
  }
}

/**
 * Run lead attribution job (if called directly)
 */
if (require.main === module) {
  attributeLeads()
    .then(() => {
      logger.info('Lead attribution job finished successfully');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Lead attribution job failed', { error });
      process.exit(1);
    });
}
