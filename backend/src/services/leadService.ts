import { Lead } from '../types';
import pool from '../config/database';

interface LeadFilters {
  status?: string;
  page: number;
  limit: number;
}

// Helper function to transform snake_case database fields to camelCase
const transformLead = (dbLead: any): Lead => ({
  id: dbLead.id,
  userName: dbLead.user_name,
  userEmail: dbLead.user_email,
  userPhone: dbLead.user_phone,
  category: dbLead.category,
  zip: dbLead.zip,
  projectSummary: dbLead.project_summary,
  selectedProvider: dbLead.selected_provider,
  consentAt: dbLead.consent_at,
  status: dbLead.status,
  territoryId: dbLead.territory_id,
  disputeStatus: dbLead.dispute_status,
  invoiceLineId: dbLead.invoice_line_id,
  createdAt: dbLead.created_at,
  updatedAt: dbLead.updated_at,
});

class LeadService {
  async getLeadsByProvider(providerId: string, filters: LeadFilters): Promise<any> {
    const { status, page, limit } = filters;
    const offset = (page - 1) * limit;

    let query = `
      SELECT * FROM lead
      WHERE selected_provider = $1
    `;
    const params: any[] = [providerId];

    if (status) {
      params.push(status);
      query += ` AND status = $${params.length}`;
    }

    query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);

    const countQuery = `
      SELECT COUNT(*) FROM lead WHERE selected_provider = $1 ${status ? 'AND status = $2' : ''}
    `;
    const countParams = status ? [providerId, status] : [providerId];
    const countResult = await pool.query(countQuery, countParams);

    const total = parseInt(countResult.rows[0].count, 10);

    return {
      data: result.rows.map(transformLead),
      total,
      page,
      pageSize: limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getLeadById(id: string): Promise<Lead> {
    const result = await pool.query('SELECT * FROM lead WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      throw new Error('Lead not found');
    }

    return transformLead(result.rows[0]);
  }

  async updateLeadStatus(id: string, status: string, providerId: string): Promise<Lead> {
    const result = await pool.query(
      `UPDATE lead
       SET status = $1, updated_at = NOW()
       WHERE id = $2 AND selected_provider = $3
       RETURNING *`,
      [status, id, providerId]
    );

    if (result.rows.length === 0) {
      throw new Error('Lead not found or unauthorized');
    }

    return transformLead(result.rows[0]);
  }

  async updateLead(id: string, updateData: Partial<{user_name: string, user_email: string, user_phone: string, project_summary: string}>, providerId: string): Promise<Lead> {
    const allowedFields = ['user_name', 'user_email', 'user_phone', 'project_summary'];
    const updates: string[] = [];
    const values: any[] = [];
    let paramCounter = 1;

    Object.keys(updateData).forEach(key => {
      if (allowedFields.includes(key) && updateData[key as keyof typeof updateData] !== undefined) {
        updates.push(`${key} = $${paramCounter}`);
        values.push(updateData[key as keyof typeof updateData]);
        paramCounter++;
      }
    });

    if (updates.length === 0) {
      throw new Error('No valid fields to update');
    }

    updates.push(`updated_at = NOW()`);
    values.push(id, providerId);

    const query = `
      UPDATE lead
      SET ${updates.join(', ')}
      WHERE id = $${paramCounter} AND selected_provider = $${paramCounter + 1}
      RETURNING *
    `;

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      throw new Error('Lead not found or unauthorized');
    }

    return transformLead(result.rows[0]);
  }

  async declineLead(id: string, providerId: string): Promise<void> {
    const result = await pool.query(
      `UPDATE lead
       SET status = 'Lost', updated_at = NOW()
       WHERE id = $1 AND selected_provider = $2`,
      [id, providerId]
    );

    if (result.rowCount === 0) {
      throw new Error('Lead not found or unauthorized');
    }
  }

  async getLeadNotes(leadId: string, providerId: string): Promise<any[]> {
    // First verify the lead belongs to the provider
    const lead = await this.getLeadById(leadId);
    if (lead.selectedProvider !== providerId) {
      throw new Error('Unauthorized');
    }

    const result = await pool.query(
      `SELECT * FROM lead_notes
       WHERE lead_id = $1
       ORDER BY created_at DESC`,
      [leadId]
    );

    return result.rows;
  }

  async addLeadNote(leadId: string, note: string, userId: string, providerId: string): Promise<any> {
    // First verify the lead belongs to the provider
    const lead = await this.getLeadById(leadId);
    if (lead.selectedProvider !== providerId) {
      throw new Error('Unauthorized');
    }

    const result = await pool.query(
      `INSERT INTO lead_notes (lead_id, user_id, note, created_at)
       VALUES ($1, $2, $3, NOW())
       RETURNING *`,
      [leadId, userId, note]
    );

    return result.rows[0];
  }

  async disputeLead(id: string, reason: string, providerId: string): Promise<Lead> {
    const result = await pool.query(
      `UPDATE lead
       SET dispute_status = 'Pending', updated_at = NOW()
       WHERE id = $1 AND selected_provider = $2
       RETURNING *`,
      [id, providerId]
    );

    if (result.rows.length === 0) {
      throw new Error('Lead not found or unauthorized');
    }

    // Also create a dispute record
    await pool.query(
      `INSERT INTO lead_disputes (lead_id, provider_id, reason, status, created_at)
       VALUES ($1, $2, $3, 'Pending', NOW())`,
      [id, providerId, reason]
    );

    return transformLead(result.rows[0]);
  }
}

export default new LeadService();
