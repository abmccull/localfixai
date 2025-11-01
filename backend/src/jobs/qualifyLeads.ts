import etlService from '../services/etlService';
import logger from '../utils/logger';

/**
 * Lead Qualification Job
 *
 * Applies business rules to leads:
 * - Geo/service validation
 * - Spam detection (missing fields, profanity, disposable emails, duplicates)
 * - Lead scoring and prioritization
 * - Updates lead_qualification table
 *
 * This job is idempotent and can be safely re-run.
 */

interface QualifyLeadsOptions {
  batchSize?: number;
  maxBatches?: number;
}

/**
 * Qualify leads in batches until all are qualified or max batches reached
 */
export async function qualifyLeads(options: QualifyLeadsOptions = {}): Promise<void> {
  const { batchSize = 100, maxBatches = 10 } = options;

  logger.info('Starting lead qualification job', { batchSize, maxBatches });

  let totalQualified = 0;
  let totalSpam = 0;
  let totalUnqualified = 0;
  let batchCount = 0;
  const startTime = Date.now();

  try {
    while (batchCount < maxBatches) {
      logger.info(`Processing batch ${batchCount + 1}/${maxBatches}`);

      const results = await etlService.qualifyLeads(batchSize);

      if (results.length === 0) {
        logger.info('No more leads to qualify');
        break;
      }

      const qualified = results.filter(r => r.isQualified).length;
      const spam = results.filter(r => r.isSpam).length;
      const unqualified = results.filter(r => !r.isQualified && !r.isSpam).length;

      totalQualified += qualified;
      totalSpam += spam;
      totalUnqualified += unqualified;
      batchCount++;

      // Calculate average scores for this batch
      const avgScore = results.reduce((sum, r) => sum + r.leadScore, 0) / results.length;
      const avgSpamScore = results.reduce((sum, r) => sum + r.spamScore, 0) / results.length;

      logger.info(`Batch ${batchCount} completed`, {
        qualified,
        spam,
        unqualified,
        avgScore: avgScore.toFixed(2),
        avgSpamScore: avgSpamScore.toFixed(2),
        totalQualified,
        totalSpam,
        totalUnqualified,
      });

      // If we processed fewer leads than batch size, we're done
      if (results.length < batchSize) {
        logger.info('Qualified all available leads');
        break;
      }
    }

    const duration = Date.now() - startTime;
    const qualificationRate = totalQualified + totalSpam + totalUnqualified > 0
      ? ((totalQualified / (totalQualified + totalSpam + totalUnqualified)) * 100).toFixed(2)
      : '0.00';

    logger.info('Lead qualification job completed', {
      totalQualified,
      totalSpam,
      totalUnqualified,
      qualificationRate: `${qualificationRate}%`,
      batches: batchCount,
      duration: `${duration}ms`,
    });
  } catch (error) {
    logger.error('Lead qualification job failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      totalQualified,
      totalSpam,
      totalUnqualified,
    });
    throw error;
  }
}

/**
 * Run lead qualification job (if called directly)
 */
if (require.main === module) {
  qualifyLeads()
    .then(() => {
      logger.info('Lead qualification job finished successfully');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Lead qualification job failed', { error });
      process.exit(1);
    });
}
