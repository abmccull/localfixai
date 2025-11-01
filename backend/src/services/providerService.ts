import { ProviderOrg, Territory } from '../types';
import pool from '../config/database';

class ProviderService {
  async getProviderById(id: string): Promise<ProviderOrg> {
    const result = await pool.query(
      'SELECT * FROM provider_orgs WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      throw new Error('Provider not found');
    }

    return result.rows[0];
  }

  async updateProvider(id: string, data: Partial<ProviderOrg>): Promise<ProviderOrg> {
    const fields = [];
    const values = [];
    let paramCount = 1;

    for (const [key, value] of Object.entries(data)) {
      fields.push(`${key} = $${paramCount}`);
      values.push(value);
      paramCount++;
    }

    values.push(id);

    const query = `
      UPDATE provider_orgs
      SET ${fields.join(', ')}, updated_at = NOW()
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      throw new Error('Provider not found');
    }

    return result.rows[0];
  }

  async getTerritories(providerId: string): Promise<Territory[]> {
    const result = await pool.query(
      `SELECT t.* FROM territories t
       INNER JOIN provider_territories pt ON t.id = pt.territory_id
       WHERE pt.provider_id = $1`,
      [providerId]
    );

    return result.rows;
  }

  async updateTerritories(providerId: string, territoryIds: string[]): Promise<{ success: boolean }> {
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Remove existing territories
      await client.query(
        'DELETE FROM provider_territories WHERE provider_id = $1',
        [providerId]
      );

      // Add new territories
      if (territoryIds.length > 0) {
        const values = territoryIds.map((tid, idx) =>
          `($1, $${idx + 2})`
        ).join(', ');

        await client.query(
          `INSERT INTO provider_territories (provider_id, territory_id) VALUES ${values}`,
          [providerId, ...territoryIds]
        );
      }

      await client.query('COMMIT');

      return { success: true };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getDocuments(providerId: string): Promise<any[]> {
    const result = await pool.query(
      'SELECT * FROM provider_documents WHERE provider_id = $1 ORDER BY created_at DESC',
      [providerId]
    );

    return result.rows;
  }

  async uploadDocument(providerId: string, file: any, type: string): Promise<any> {
    // This would integrate with S3 or similar file storage
    // For now, return a stub
    const result = await pool.query(
      `INSERT INTO provider_documents (provider_id, type, filename, url, created_at)
       VALUES ($1, $2, $3, $4, NOW())
       RETURNING *`,
      [providerId, type, file.originalname, `/uploads/${file.filename}`]
    );

    return result.rows[0];
  }

  async deleteDocument(providerId: string, documentId: string): Promise<void> {
    await pool.query(
      'DELETE FROM provider_documents WHERE provider_id = $1 AND id = $2',
      [providerId, documentId]
    );
  }

  async getServiceAreas(providerId: string): Promise<string[]> {
    const result = await pool.query(
      'SELECT service_areas FROM provider_orgs WHERE id = $1',
      [providerId]
    );

    if (result.rows.length === 0) {
      throw new Error('Provider not found');
    }

    return result.rows[0].service_areas || [];
  }

  async updateServiceAreas(providerId: string, serviceAreas: string[]): Promise<{ success: boolean }> {
    await pool.query(
      'UPDATE provider_orgs SET service_areas = $1, updated_at = NOW() WHERE id = $2',
      [serviceAreas, providerId]
    );

    return { success: true };
  }
}

export default new ProviderService();
