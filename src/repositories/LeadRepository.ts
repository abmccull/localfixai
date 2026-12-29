import { db } from '../database/connection';
import { Lead, LeadStatus } from '../types';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export class LeadRepository {
  /**
   * Create a new lead with soft hold
   */
  async create(data: {
    userName: string;
    userEmail: string;
    userPhone: string;
    category: string;
    zip: string;
    projectSummary?: string;
    selectedProvider: string;
    territoryId?: string;
    softHoldDurationMinutes: number;
  }): Promise<Lead> {
    const query = `
      INSERT INTO lead (
        id,
        user_name,
        user_email,
        user_phone,
        category,
        zip,
        project_summary,
        selected_provider,
        consent_at,
        status,
        territory_id,
        soft_hold_expiry
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, NOW(), 'HeldA', $9,
        NOW() + INTERVAL '1 minute' * $10
      )
      RETURNING *
    `;

    try {
      const leadId = uuidv4();
      const result = await db.query(query, [
        leadId,
        data.userName,
        data.userEmail,
        data.userPhone,
        data.category,
        data.zip,
        data.projectSummary || null,
        data.selectedProvider,
        data.territoryId || null,
        data.softHoldDurationMinutes,
      ]);

      return this.mapRowToLead(result.rows[0]);
    } catch (error) {
      logger.error('Error creating lead', { data, error });
      throw error;
    }
  }

  /**
   * Find lead by ID
   */
  async findById(leadId: string): Promise<Lead | null> {
    const query = `
      SELECT * FROM lead WHERE id = $1
    `;

    try {
      const result = await db.query(query, [leadId]);

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToLead(result.rows[0]);
    } catch (error) {
      logger.error('Error finding lead by ID', { leadId, error });
      throw error;
    }
  }

  /**
   * Update lead status
   */
  async updateStatus(leadId: string, status: LeadStatus | string): Promise<boolean> {
    const query = `
      UPDATE lead
      SET status = $1, updated_at = NOW()
      WHERE id = $2
    `;

    try {
      const result = await db.query(query, [status, leadId]);
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      logger.error('Error updating lead status', { leadId, status, error });
      throw error;
    }
  }

  /**
   * Update lead to offer backup provider
   */
  async offerBackupProvider(
    leadId: string,
    backupProviderId: string
  ): Promise<boolean> {
    const query = `
      UPDATE lead
      SET
        status = 'OfferB',
        selected_provider = $1,
        updated_at = NOW()
      WHERE id = $2
    `;

    try {
      const result = await db.query(query, [backupProviderId, leadId]);
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      logger.error('Error offering backup provider', {
        leadId,
        backupProviderId,
        error,
      });
      throw error;
    }
  }

  /**
   * Extend soft hold expiry
   */
  async extendSoftHold(
    leadId: string,
    additionalMinutes: number
  ): Promise<boolean> {
    const query = `
      UPDATE lead
      SET
        soft_hold_expiry = soft_hold_expiry + INTERVAL '1 minute' * $1,
        updated_at = NOW()
      WHERE id = $2 AND soft_hold_expiry > NOW()
    `;

    try {
      const result = await db.query(query, [additionalMinutes, leadId]);
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      logger.error('Error extending soft hold', { leadId, error });
      throw error;
    }
  }

  /**
   * Clean up expired soft holds (should be run periodically)
   */
  async cleanupExpiredHolds(): Promise<number> {
    const query = `
      UPDATE lead
      SET status = 'Lost', soft_hold_expiry = NULL, updated_at = NOW()
      WHERE soft_hold_expiry < NOW()
        AND status IN ('HeldA', 'OfferB', 'HeldB')
      RETURNING id
    `;

    try {
      const result = await db.query(query);
      const count = result.rowCount ?? 0;

      if (count > 0) {
        logger.info(`Cleaned up ${count} expired soft holds`);
      }

      return count;
    } catch (error) {
      logger.error('Error cleaning up expired holds', error);
      throw error;
    }
  }

  /**
   * Get leads by provider
   */
  async findByProvider(
    providerId: string,
    status?: LeadStatus
  ): Promise<Lead[]> {
    let query = `
      SELECT * FROM lead
      WHERE selected_provider = $1
    `;

    const params: any[] = [providerId];

    if (status) {
      query += ` AND status = $2`;
      params.push(status);
    }

    query += ` ORDER BY created_at DESC`;

    try {
      const result = await db.query(query, params);
      return result.rows.map((row) => this.mapRowToLead(row));
    } catch (error) {
      logger.error('Error finding leads by provider', { providerId, error });
      throw error;
    }
  }

  /**
   * Check if lead hold is still valid
   */
  async isHoldValid(leadId: string): Promise<boolean> {
    const query = `
      SELECT soft_hold_expiry FROM lead
      WHERE id = $1 AND status IN ('HeldA', 'OfferB', 'HeldB')
    `;

    try {
      const result = await db.query(query, [leadId]);

      if (result.rows.length === 0) {
        return false;
      }

      const { soft_hold_expiry } = result.rows[0];

      if (!soft_hold_expiry) {
        return false;
      }

      return new Date(soft_hold_expiry) > new Date();
    } catch (error) {
      logger.error('Error checking hold validity', { leadId, error });
      return false;
    }
  }

  /**
   * Helper to map database row to Lead type
   */
  private mapRowToLead(row: any): Lead {
    return {
      id: row.id,
      userName: row.user_name,
      userEmail: row.user_email,
      userPhone: row.user_phone,
      category: row.category,
      zip: row.zip,
      projectSummary: row.project_summary,
      selectedProvider: row.selected_provider,
      consentAt: row.consent_at,
      status: row.status,
      territoryId: row.territory_id,
      disputeStatus: row.dispute_status,
      invoiceLineId: row.invoice_line_id,
      softHoldExpiry: row.soft_hold_expiry,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
