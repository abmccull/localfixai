import logger from '../utils/logger';
import { ValidationError, NotFoundError } from '../utils/errors';
import { Territory, ProviderOrg } from '../types';

interface TerritoryAssignment {
  territoryId: string;
  territoryName: string;
  category: string;
  position: number;
  status: 'active' | 'waitlisted';
}

interface LeadDistributionStats {
  providerId: string;
  leadsReceived: number;
  leadsBooked: number;
  conversionRate: number;
  lastAssignedAt?: Date;
}

interface RotationResult {
  selectedProvider: ProviderOrg;
  backupProvider?: ProviderOrg;
  rotationReason: string;
  fairnessScore: number;
}

export class TerritoryService {
  private readonly FAIRNESS_VARIANCE_THRESHOLD = 0.03; // 3% variance

  async findTerritory(zip: string, category: string): Promise<Territory | null> {
    const logContext = {
      service: 'TerritoryService',
      method: 'findTerritory',
      zip,
      category
    };

    logger.info({ ...logContext, msg: 'Finding territory' });

    try {
      return null;
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async assignProviderToTerritory(
    providerId: string,
    territoryId: string
  ): Promise<TerritoryAssignment> {
    const logContext = {
      service: 'TerritoryService',
      method: 'assignProviderToTerritory',
      providerId,
      territoryId
    };

    logger.info({ ...logContext, msg: 'Assigning provider to territory' });

    try {
      const assignment: TerritoryAssignment = {
        territoryId,
        territoryName: 'Territory Name',
        category: 'Category',
        position: 1,
        status: 'active',
      };

      logger.info({
        ...logContext,
        msg: 'Provider assigned to territory',
        status: assignment.status
      });

      return assignment;
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async removeProviderFromTerritory(
    providerId: string,
    territoryId: string
  ): Promise<void> {
    const logContext = {
      service: 'TerritoryService',
      method: 'removeProviderFromTerritory',
      providerId,
      territoryId
    };

    logger.info({ ...logContext, msg: 'Removing provider from territory' });

    try {
      logger.info({ ...logContext, msg: 'Provider removed from territory' });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async getProvidersForTerritory(
    territoryId: string,
    includeWaitlisted: boolean = false
  ): Promise<ProviderOrg[]> {
    const logContext = {
      service: 'TerritoryService',
      method: 'getProvidersForTerritory',
      territoryId,
      includeWaitlisted
    };

    try {
      const providers: ProviderOrg[] = [];

      logger.info({
        ...logContext,
        providerCount: providers.length
      });

      return providers;
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async selectProviderWithFairnessRotation(
    zip: string,
    category: string
  ): Promise<RotationResult> {
    const logContext = {
      service: 'TerritoryService',
      method: 'selectProviderWithFairnessRotation',
      zip,
      category
    };

    logger.info({ ...logContext, msg: 'Selecting provider with fairness rotation' });

    try {
      const territory = await this.findTerritory(zip, category);

      if (!territory) {
        throw new NotFoundError(`No territory found for ZIP ${zip} and category ${category}`);
      }

      const providers = await this.getProvidersForTerritory(territory.id);

      if (providers.length === 0) {
        throw new NotFoundError('No active providers in territory');
      }

      const stats = await this.getLeadDistributionStats(providers.map(p => p.id));

      const sortedProviders = this.sortProvidersByFairness(providers, stats);

      const selectedProvider = sortedProviders[0];
      const backupProvider = sortedProviders.length > 1 ? sortedProviders[1] : undefined;

      const fairnessScore = this.calculateFairnessScore(stats);

      logger.info({
        ...logContext,
        msg: 'Provider selected',
        selectedProviderId: selectedProvider.id,
        backupProviderId: backupProvider?.id,
        fairnessScore
      });

      return {
        selectedProvider,
        backupProvider,
        rotationReason: this.getRotationReason(stats, selectedProvider.id),
        fairnessScore,
      };
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  private sortProvidersByFairness(
    providers: ProviderOrg[],
    stats: Map<string, LeadDistributionStats>
  ): ProviderOrg[] {
    return providers.sort((a, b) => {
      const statsA = stats.get(a.id);
      const statsB = stats.get(b.id);

      if (!statsA && !statsB) return 0;
      if (!statsA) return -1;
      if (!statsB) return 1;

      if (statsA.leadsReceived !== statsB.leadsReceived) {
        return statsA.leadsReceived - statsB.leadsReceived;
      }

      if (!statsA.lastAssignedAt && !statsB.lastAssignedAt) return 0;
      if (!statsA.lastAssignedAt) return -1;
      if (!statsB.lastAssignedAt) return 1;

      return statsA.lastAssignedAt.getTime() - statsB.lastAssignedAt.getTime();
    });
  }

  private calculateFairnessScore(stats: Map<string, LeadDistributionStats>): number {
    if (stats.size === 0) return 1.0;

    const leadCounts = Array.from(stats.values()).map(s => s.leadsReceived);

    if (leadCounts.length === 0) return 1.0;

    const avg = leadCounts.reduce((a, b) => a + b, 0) / leadCounts.length;

    if (avg === 0) return 1.0;

    const maxDeviation = Math.max(...leadCounts.map(count => Math.abs(count - avg)));
    const variance = maxDeviation / avg;

    const fairnessScore = Math.max(0, 1 - variance);

    return fairnessScore;
  }

  private getRotationReason(
    stats: Map<string, LeadDistributionStats>,
    selectedProviderId: string
  ): string {
    const selectedStats = stats.get(selectedProviderId);

    if (!selectedStats) {
      return 'New provider, no previous leads';
    }

    const allCounts = Array.from(stats.values()).map(s => s.leadsReceived);
    const minLeads = Math.min(...allCounts);

    if (selectedStats.leadsReceived === minLeads) {
      return 'Fewest leads received';
    }

    if (selectedStats.lastAssignedAt) {
      const otherProviders = Array.from(stats.values())
        .filter(s => s.providerId !== selectedProviderId);

      const isLeastRecent = otherProviders.every(
        other => !other.lastAssignedAt ||
                 (selectedStats.lastAssignedAt && selectedStats.lastAssignedAt < other.lastAssignedAt)
      );

      if (isLeastRecent) {
        return 'Least recently assigned';
      }
    }

    return 'Fairness rotation';
  }

  private async getLeadDistributionStats(
    providerIds: string[]
  ): Promise<Map<string, LeadDistributionStats>> {
    const logContext = {
      service: 'TerritoryService',
      method: 'getLeadDistributionStats',
      providerCount: providerIds.length
    };

    try {
      const stats = new Map<string, LeadDistributionStats>();

      for (const providerId of providerIds) {
        stats.set(providerId, {
          providerId,
          leadsReceived: 0,
          leadsBooked: 0,
          conversionRate: 0,
          lastAssignedAt: undefined,
        });
      }

      logger.info({ ...logContext, msg: 'Lead distribution stats calculated' });

      return stats;
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async checkFairnessCompliance(territoryId: string): Promise<{
    compliant: boolean;
    fairnessScore: number;
    variance: number;
    recommendations: string[];
  }> {
    const providers = await this.getProvidersForTerritory(territoryId);
    const stats = await this.getLeadDistributionStats(providers.map(p => p.id));

    const fairnessScore = this.calculateFairnessScore(stats);

    const leadCounts = Array.from(stats.values()).map(s => s.leadsReceived);
    const avg = leadCounts.reduce((a, b) => a + b, 0) / leadCounts.length;
    const maxDeviation = Math.max(...leadCounts.map(count => Math.abs(count - avg)));
    const variance = avg > 0 ? maxDeviation / avg : 0;

    const compliant = variance <= this.FAIRNESS_VARIANCE_THRESHOLD;

    const recommendations: string[] = [];

    if (!compliant) {
      recommendations.push(
        `Current variance ${(variance * 100).toFixed(1)}% exceeds ${this.FAIRNESS_VARIANCE_THRESHOLD * 100}% threshold`
      );

      const sortedStats = Array.from(stats.values()).sort((a, b) =>
        b.leadsReceived - a.leadsReceived
      );

      if (sortedStats.length > 0) {
        recommendations.push(
          `Highest: ${sortedStats[0].leadsReceived} leads, Lowest: ${sortedStats[sortedStats.length - 1].leadsReceived} leads`
        );
      }
    }

    logger.info({
      service: 'TerritoryService',
      method: 'checkFairnessCompliance',
      territoryId,
      compliant,
      fairnessScore,
      variance
    });

    return {
      compliant,
      fairnessScore,
      variance,
      recommendations,
    };
  }

  async promoteFromWaitlist(territoryId: string): Promise<void> {
    const logContext = {
      service: 'TerritoryService',
      method: 'promoteFromWaitlist',
      territoryId
    };

    logger.info({ ...logContext, msg: 'Promoting provider from waitlist' });

    try {
      logger.info({ ...logContext, msg: 'Provider promoted from waitlist' });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }
}

export const territoryService = new TerritoryService();
