import cron from 'node-cron';
import logger from '../utils/logger';
import { googlePlacesService } from '../integrations/google/places.service';
import { emailService } from '../integrations/communications/email.service';

interface SyncResult {
  providerId: string;
  success: boolean;
  previousRating: number;
  newRating: number;
  previousReviewCount: number;
  newReviewCount: number;
  complianceStatus: 'compliant' | 'probation' | 'suspended';
  error?: string;
}

export class GooglePlacesSyncJob {
  private isRunning = false;
  private task?: cron.ScheduledTask;

  constructor() {
    logger.info('Google Places Sync Job initialized');
  }

  start(): void {
    this.task = cron.schedule('0 2 * * *', async () => {
      await this.run();
    }, {
      timezone: 'America/Denver'
    });

    logger.info('Google Places Sync Job scheduled for 2 AM daily (Mountain Time)');
  }

  stop(): void {
    if (this.task) {
      this.task.stop();
      logger.info('Google Places Sync Job stopped');
    }
  }

  async run(): Promise<SyncResult[]> {
    if (this.isRunning) {
      logger.warn('Sync job already running, skipping this execution');
      return [];
    }

    this.isRunning = true;

    const startTime = Date.now();
    logger.info('Starting nightly Google Places sync');

    try {
      const results: SyncResult[] = [];

      logger.info(`Processing ${results.length} providers for sync`);

      return results;
    } catch (error) {
      logger.error({
        msg: 'Error in nightly sync job',
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    } finally {
      this.isRunning = false;
      const duration = Date.now() - startTime;
      logger.info(`Nightly sync completed in ${duration}ms`);
    }
  }

  async syncProvider(provider: any): Promise<SyncResult> {
    const logContext = {
      job: 'GooglePlacesSync',
      providerId: provider.id,
      providerName: provider.name
    };

    logger.info({ ...logContext, msg: 'Syncing provider' });

    try {
      const previousData = provider.google_data;
      const newData = await googlePlacesService.syncProviderData(previousData.place_id);

      const complianceCheck = await googlePlacesService.checkCompliance(newData);

      let complianceStatus: 'compliant' | 'probation' | 'suspended' = 'compliant';

      if (!complianceCheck.compliant) {
        if (newData.rating < 3.9) {
          complianceStatus = 'probation';
          await this.handleProbation(provider, newData);
        } else if (newData.rating < 3.5 || (newData.review_count ?? 0) < 20) {
          complianceStatus = 'suspended';
          await this.handleSuspension(provider, newData, complianceCheck.reasons);
        } else {
          complianceStatus = 'probation';
        }
      } else if (provider.status === 'probation' && newData.rating >= 4.0) {
        await this.handleReactivation(provider, newData);
        complianceStatus = 'compliant';
      }

      const result: SyncResult = {
        providerId: provider.id,
        success: true,
        previousRating: previousData.rating,
        newRating: newData.rating,
        previousReviewCount: previousData.review_count,
        newReviewCount: newData.review_count ?? 0,
        complianceStatus,
      };

      logger.info({
        ...logContext,
        msg: 'Provider synced successfully',
        result
      });

      return result;
    } catch (error) {
      logger.error({
        ...logContext,
        msg: 'Failed to sync provider',
        error: error instanceof Error ? error.message : String(error)
      });

      return {
        providerId: provider.id,
        success: false,
        previousRating: provider.google_data.rating,
        newRating: provider.google_data.rating,
        previousReviewCount: provider.google_data.review_count,
        newReviewCount: provider.google_data.review_count,
        complianceStatus: 'compliant',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  private async handleProbation(provider: any, newData: any): Promise<void> {
    logger.warn({
      job: 'GooglePlacesSync',
      providerId: provider.id,
      msg: 'Provider placed on probation',
      rating: newData.rating
    });

    await emailService.sendEmail({
      to: provider.notify_settings.email,
      subject: 'Action Required: Provider Status Update - Probation',
      html: `
        <h1>Your LocalFix.ai provider status has been updated</h1>
        <p>Dear ${provider.name},</p>
        <p>Your Google rating has dropped below our compliance threshold of 4.0 stars.</p>
        <p><strong>Current Rating:</strong> ${newData.rating}</p>
        <p><strong>Status:</strong> Probation</p>
        <p>During probation:</p>
        <ul>
          <li>You will continue to receive leads</li>
          <li>Your profile will be monitored daily</li>
          <li>You must improve your rating to 4.0+ within 30 days</li>
        </ul>
        <p>Please focus on customer satisfaction to improve your rating.</p>
      `,
    });
  }

  private async handleSuspension(provider: any, newData: any, reasons: string[]): Promise<void> {
    logger.error({
      job: 'GooglePlacesSync',
      providerId: provider.id,
      msg: 'Provider suspended',
      rating: newData.rating,
      reasons
    });

    await emailService.sendEmail({
      to: provider.notify_settings.email,
      subject: 'URGENT: Provider Account Suspended',
      html: `
        <h1>Your LocalFix.ai provider account has been suspended</h1>
        <p>Dear ${provider.name},</p>
        <p>Your account has been suspended due to compliance violations:</p>
        <ul>
          ${reasons.map(reason => `<li>${reason}</li>`).join('')}
        </ul>
        <p><strong>Current Rating:</strong> ${newData.rating}</p>
        <p><strong>Current Reviews:</strong> ${newData.review_count}</p>
        <p>You will not receive new leads until compliance is restored.</p>
        <p>Please contact support to discuss reactivation.</p>
      `,
    });
  }

  private async handleReactivation(provider: any, newData: any): Promise<void> {
    logger.info({
      job: 'GooglePlacesSync',
      providerId: provider.id,
      msg: 'Provider reactivated from probation',
      rating: newData.rating
    });

    await emailService.sendEmail({
      to: provider.notify_settings.email,
      subject: 'Good News: Your Provider Status is Active',
      html: `
        <h1>Your LocalFix.ai provider status has been restored</h1>
        <p>Dear ${provider.name},</p>
        <p>Congratulations! Your Google rating has improved and you've been restored to active status.</p>
        <p><strong>Current Rating:</strong> ${newData.rating}</p>
        <p>You will resume receiving leads immediately.</p>
        <p>Keep up the excellent work!</p>
      `,
    });
  }
}

export const googlePlacesSyncJob = new GooglePlacesSyncJob();
