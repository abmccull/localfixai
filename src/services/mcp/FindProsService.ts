import { FindProsInput, FindProsOutput, ProviderCard } from '../../types';
import { ProviderRepository } from '../../repositories/ProviderRepository';
import { cache } from '../../cache/redis';
import { logger } from '../../utils/logger';
import { ValidationError, NotFoundError } from '../../types';
import { config } from '../../config';

export class FindProsService {
  private providerRepo: ProviderRepository;

  constructor() {
    this.providerRepo = new ProviderRepository();
  }

  /**
   * MCP Tool: find_pros
   * Returns top 2 vetted providers matching category and serving the ZIP
   * Filters: Licensed, insured, ≥4.0★ Google rating, ≥30 reviews, active status
   */
  async execute(input: FindProsInput): Promise<FindProsOutput> {
    const startTime = Date.now();

    try {
      // Validate input
      this.validateInput(input);

      const { category, zip } = input;

      // Normalize category (lowercase, trim)
      const normalizedCategory = category.toLowerCase().trim();

      // Check cache first
      const cached = await cache.getFindProsResults(normalizedCategory, zip);
      if (cached) {
        logger.info('Returning cached find_pros results', {
          category: normalizedCategory,
          zip,
          providerCount: cached.length,
        });
        return {
          providers: cached,
          matchedCategory: normalizedCategory,
        };
      }

      // Find territory for the category and ZIP
      const territory = await this.providerRepo.findTerritory(
        normalizedCategory,
        zip
      );

      if (!territory) {
        throw new NotFoundError(
          `No service available for ${category} in ZIP ${zip}. Please try a nearby ZIP code or check back later.`,
          { category: normalizedCategory, zip }
        );
      }

      // Find eligible providers
      const providers = await this.providerRepo.findEligibleProviders(
        normalizedCategory,
        zip,
        config.app.maxProvidersPerCategory
      );

      if (providers.length === 0) {
        throw new NotFoundError(
          `No qualified providers available for ${category} in ZIP ${zip} at this time. Please try again later or contact support.`,
          { category: normalizedCategory, zip }
        );
      }

      // Cache the results (5 minutes TTL)
      await cache.cacheFindProsResults(
        normalizedCategory,
        zip,
        providers,
        300
      );

      const duration = Date.now() - startTime;

      logger.info('find_pros completed successfully', {
        category: normalizedCategory,
        zip,
        providerCount: providers.length,
        durationMs: duration,
      });

      return {
        providers,
        matchedCategory: normalizedCategory,
        territory: territory.name,
      };
    } catch (error) {
      logger.error('find_pros failed', {
        input,
        error,
      });
      throw error;
    }
  }

  /**
   * Validate input parameters
   */
  private validateInput(input: FindProsInput): void {
    if (!input.category || input.category.trim() === '') {
      throw new ValidationError('Category is required');
    }

    if (!input.zip || input.zip.trim() === '') {
      throw new ValidationError('ZIP code is required');
    }

    // Validate ZIP code format (5 digits)
    const zipPattern = /^\d{5}$/;
    if (!zipPattern.test(input.zip)) {
      throw new ValidationError('Invalid ZIP code format. Must be 5 digits.');
    }

    // Validate category against allowed list
    const allowedCategories = [
      'plumbing',
      'roofing',
      'electrical',
      'hvac',
      'flooring',
    ];

    const normalizedCategory = input.category.toLowerCase().trim();
    if (!allowedCategories.includes(normalizedCategory)) {
      throw new ValidationError(
        `Category "${input.category}" is not supported. Supported categories: ${allowedCategories.join(', ')}`
      );
    }
  }

  /**
   * Helper method to enrich provider data with additional metadata
   */
  private async enrichProviderData(
    providers: ProviderCard[]
  ): Promise<ProviderCard[]> {
    return Promise.all(
      providers.map(async (provider) => {
        // Check eligibility and get detailed reason if needed
        const eligibility = await this.providerRepo.checkEligibility(
          provider.providerId
        );

        return {
          ...provider,
          // You could add additional metadata here if needed
        };
      })
    );
  }
}
