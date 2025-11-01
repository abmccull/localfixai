import { db } from '../database/connection';
import { Appointment, AppointmentStatus } from '../types';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export class AppointmentRepository {
  /**
   * Create a new appointment
   */
  async create(data: {
    leadId: string;
    providerId: string;
    startTime: Date;
    endTime: Date;
    visitType: 'OnSite' | 'Virtual';
    address?: string;
    sourceSelection: 'primary' | 'backup';
    slaMinutes: number;
  }): Promise<Appointment> {
    const query = `
      INSERT INTO appointment (
        id,
        lead_id,
        provider_id,
        start_time,
        end_time,
        visit_type,
        address,
        status,
        source_selection,
        sla_deadline
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, 'Pending', $8,
        NOW() + INTERVAL '1 minute' * $9
      )
      RETURNING *
    `;

    try {
      const appointmentId = uuidv4();
      const result = await db.query(query, [
        appointmentId,
        data.leadId,
        data.providerId,
        data.startTime,
        data.endTime,
        data.visitType,
        data.address || null,
        data.sourceSelection,
        data.slaMinutes,
      ]);

      return this.mapRowToAppointment(result.rows[0]);
    } catch (error) {
      logger.error('Error creating appointment', { data, error });
      throw error;
    }
  }

  /**
   * Find appointment by ID
   */
  async findById(appointmentId: string): Promise<Appointment | null> {
    const query = `
      SELECT * FROM appointment WHERE id = $1
    `;

    try {
      const result = await db.query(query, [appointmentId]);

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToAppointment(result.rows[0]);
    } catch (error) {
      logger.error('Error finding appointment by ID', { appointmentId, error });
      throw error;
    }
  }

  /**
   * Update appointment status
   */
  async updateStatus(
    appointmentId: string,
    status: AppointmentStatus
  ): Promise<boolean> {
    const query = `
      UPDATE appointment
      SET
        status = $1,
        confirmed_at = CASE WHEN $1 = 'Confirmed' THEN NOW() ELSE confirmed_at END,
        updated_at = NOW()
      WHERE id = $2
    `;

    try {
      const result = await db.query(query, [status, appointmentId]);
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      logger.error('Error updating appointment status', {
        appointmentId,
        status,
        error,
      });
      throw error;
    }
  }

  /**
   * Confirm appointment (provider confirms)
   */
  async confirm(appointmentId: string): Promise<boolean> {
    const query = `
      UPDATE appointment
      SET
        status = 'Confirmed',
        confirmed_at = NOW(),
        updated_at = NOW()
      WHERE id = $1 AND status = 'Pending'
    `;

    try {
      const result = await db.query(query, [appointmentId]);
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      logger.error('Error confirming appointment', { appointmentId, error });
      throw error;
    }
  }

  /**
   * Cancel appointment
   */
  async cancel(
    appointmentId: string,
    reason?: string
  ): Promise<boolean> {
    const query = `
      UPDATE appointment
      SET
        status = 'Cancelled',
        cancelled_at = NOW(),
        cancellation_reason = $1,
        updated_at = NOW()
      WHERE id = $2
    `;

    try {
      const result = await db.query(query, [reason || null, appointmentId]);
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      logger.error('Error cancelling appointment', { appointmentId, error });
      throw error;
    }
  }

  /**
   * Set ICS URL for appointment
   */
  async setIcsUrl(appointmentId: string, icsUrl: string): Promise<boolean> {
    const query = `
      UPDATE appointment
      SET ics_url = $1, updated_at = NOW()
      WHERE id = $2
    `;

    try {
      const result = await db.query(query, [icsUrl, appointmentId]);
      return (result.rowCount ?? 0) > 0;
    } catch (error) {
      logger.error('Error setting ICS URL', { appointmentId, error });
      throw error;
    }
  }

  /**
   * Find appointments by lead
   */
  async findByLead(leadId: string): Promise<Appointment[]> {
    const query = `
      SELECT * FROM appointment
      WHERE lead_id = $1
      ORDER BY created_at DESC
    `;

    try {
      const result = await db.query(query, [leadId]);
      return result.rows.map((row) => this.mapRowToAppointment(row));
    } catch (error) {
      logger.error('Error finding appointments by lead', { leadId, error });
      throw error;
    }
  }

  /**
   * Find appointments by provider
   */
  async findByProvider(
    providerId: string,
    status?: AppointmentStatus
  ): Promise<Appointment[]> {
    let query = `
      SELECT * FROM appointment
      WHERE provider_id = $1
    `;

    const params: any[] = [providerId];

    if (status) {
      query += ` AND status = $2`;
      params.push(status);
    }

    query += ` ORDER BY start_time ASC`;

    try {
      const result = await db.query(query, params);
      return result.rows.map((row) => this.mapRowToAppointment(row));
    } catch (error) {
      logger.error('Error finding appointments by provider', {
        providerId,
        error,
      });
      throw error;
    }
  }

  /**
   * Get appointments exceeding SLA deadline (for backup workflow)
   */
  async findExceedingSLA(): Promise<Appointment[]> {
    const query = `
      SELECT * FROM appointment
      WHERE status = 'Pending'
        AND sla_deadline < NOW()
      ORDER BY sla_deadline ASC
    `;

    try {
      const result = await db.query(query);
      return result.rows.map((row) => this.mapRowToAppointment(row));
    } catch (error) {
      logger.error('Error finding appointments exceeding SLA', error);
      throw error;
    }
  }

  /**
   * Check for slot conflicts
   */
  async hasConflict(
    providerId: string,
    startTime: Date,
    endTime: Date,
    excludeAppointmentId?: string
  ): Promise<boolean> {
    let query = `
      SELECT COUNT(*) as count FROM appointment
      WHERE provider_id = $1
        AND status IN ('Pending', 'Confirmed')
        AND (
          (start_time <= $2 AND end_time > $2)
          OR (start_time < $3 AND end_time >= $3)
          OR (start_time >= $2 AND end_time <= $3)
        )
    `;

    const params: any[] = [providerId, startTime, endTime];

    if (excludeAppointmentId) {
      query += ` AND id != $4`;
      params.push(excludeAppointmentId);
    }

    try {
      const result = await db.query(query, params);
      const count = parseInt(result.rows[0].count, 10);
      return count > 0;
    } catch (error) {
      logger.error('Error checking for appointment conflicts', {
        providerId,
        startTime,
        endTime,
        error,
      });
      throw error;
    }
  }

  /**
   * Helper to map database row to Appointment type
   */
  private mapRowToAppointment(row: any): Appointment {
    return {
      id: row.id,
      leadId: row.lead_id,
      providerId: row.provider_id,
      startTime: row.start_time,
      endTime: row.end_time,
      visitType: row.visit_type,
      address: row.address,
      icsUrl: row.ics_url,
      status: row.status,
      sourceSelection: row.source_selection,
      slaDeadline: row.sla_deadline,
      confirmedAt: row.confirmed_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
