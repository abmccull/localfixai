import { db } from '../database/connection';
import { ProviderOrg, ProviderCard } from '../types';
import { logger } from '../utils/logger';
import { cache } from '../cache/redis';

export class ProviderRepository {
  /**
   * Find eligible providers by category and ZIP code
   * Applies all vetting filters: licensed, insured, ≥4.0★, ≥30 reviews, active
   */
  async findEligibleProviders(
    category: string,
    zip: string,
    limit: number = 2
  ): Promise<ProviderCard[]> {
    const query = `
      SELECT
        p.id as provider_id,
        p.name,
        p.categories,
        p.service_areas,
        p.licenses,
        p.insurance,
        p.google_data,
        (p.google_data->>'rating')::DECIMAL as rating,
        (p.google_data->>'reviewCount')::INT as review_count,
        p.google_data->>'snippet' as snippet
      FROM provider_org p
      INNER JOIN territory t ON t.category = $1 AND $2 = ANY(t.zips)
      WHERE
        p.active = true
        AND $1 = ANY(p.categories)
        AND $2 = ANY(p.service_areas)
        AND p.id = ANY(t.active_provider_ids)
        AND (p.google_data->>'rating')::DECIMAL >= 4.0
        AND (p.google_data->>'reviewCount')::INT >= 30
        AND EXISTS(
          SELECT 1 FROM jsonb_array_elements(p.licenses) AS lic
          WHERE (lic->>'expiry')::TIMESTAMPTZ > NOW()
        )
        AND EXISTS(
          SELECT 1 FROM jsonb_array_elements(p.insurance) AS ins
          WHERE (ins->>'expiry')::TIMESTAMPTZ > NOW()
        )
      ORDER BY
        (p.google_data->>'rating')::DECIMAL DESC,
        (p.google_data->>'reviewCount')::INT DESC,
        RANDOM()
      LIMIT $3
    `;

    try {
      const result = await db.query(query, [category, zip, limit]);

      return result.rows.map((row) => {
        const licenses = Array.isArray(row.licenses) ? row.licenses : [];
        const insurance = Array.isArray(row.insurance) ? row.insurance : [];

        return {
          providerId: row.provider_id,
          name: row.name,
          rating: parseFloat(row.rating),
          reviewCount: parseInt(row.review_count, 10),
          snippet: row.snippet || undefined,
          serviceAreas: row.service_areas,
          licenses: licenses.map((lic: any) => ({
            type: lic.type,
            state: lic.state,
          })),
          insuranceBadges: insurance.map((ins: any) => ins.provider),
          categories: row.categories,
        };
      });
    } catch (error) {
      logger.error('Error finding eligible providers', {
        category,
        zip,
        error,
      });
      throw error;
    }
  }

  /**
   * Get provider by ID
   */
  async findById(providerId: string): Promise<ProviderOrg | null> {
    const query = `
      SELECT * FROM provider_org WHERE id = $1
    `;

    try {
      const result = await db.query(query, [providerId]);

      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      return this.mapRowToProvider(row);
    } catch (error) {
      logger.error('Error finding provider by ID', { providerId, error });
      throw error;
    }
  }

  /**
   * Check provider eligibility (with caching)
   */
  async checkEligibility(
    providerId: string
  ): Promise<{ eligible: boolean; reason?: string }> {
    // Check cache first
    const cached = await cache.getProviderEligibility(providerId);
    if (cached) {
      return { eligible: cached.eligible, reason: cached.reason };
    }

    const query = `
      SELECT * FROM check_provider_eligibility($1)
    `;

    try {
      const result = await db.query(query, [providerId]);

      if (result.rows.length === 0) {
        return { eligible: false, reason: 'Provider not found' };
      }

      const { eligible, reason } = result.rows[0];

      // Cache the result
      await cache.cacheProviderEligibility(providerId, eligible, reason);

      return { eligible, reason };
    } catch (error) {
      logger.error('Error checking provider eligibility', { providerId, error });
      throw error;
    }
  }

  /**
   * Get provider's availability configuration
   */
  async getAvailabilityConfig(providerId: string) {
    const query = `
      SELECT availability, capacity FROM provider_org WHERE id = $1
    `;

    try {
      const result = await db.query(query, [providerId]);

      if (result.rows.length === 0) {
        return null;
      }

      return {
        availability: result.rows[0].availability,
        capacity: result.rows[0].capacity,
      };
    } catch (error) {
      logger.error('Error getting provider availability config', {
        providerId,
        error,
      });
      throw error;
    }
  }

  /**
   * Get territory for category and ZIP
   */
  async findTerritory(category: string, zip: string) {
    const query = `
      SELECT * FROM territory
      WHERE category = $1 AND $2 = ANY(zips)
      LIMIT 1
    `;

    try {
      const result = await db.query(query, [category, zip]);

      if (result.rows.length === 0) {
        return null;
      }

      return result.rows[0];
    } catch (error) {
      logger.error('Error finding territory', { category, zip, error });
      throw error;
    }
  }

  /**
   * Helper to map database row to ProviderOrg type
   */
  private mapRowToProvider(row: any): ProviderOrg {
    return {
      id: row.id,
      name: row.name,
      categories: row.categories,
      serviceAreas: row.service_areas,
      licenses: row.licenses,
      insurance: row.insurance,
      googleData: row.google_data,
      availability: row.availability,
      capacity: row.capacity,
      billing: row.billing,
      notifySettings: row.notify_settings,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
