import { Appointment } from '../types';
import pool from '../config/database';

interface AppointmentFilters {
  startDate?: string;
  endDate?: string;
  status?: string;
}

class AppointmentService {
  async getAppointmentsByProvider(providerId: string, filters: AppointmentFilters): Promise<Appointment[]> {
    let query = `
      SELECT * FROM appointment
      WHERE provider_id = $1
    `;
    const params: any[] = [providerId];

    if (filters.startDate) {
      params.push(filters.startDate);
      query += ` AND start_time >= $${params.length}`;
    }

    if (filters.endDate) {
      params.push(filters.endDate);
      query += ` AND end_time <= $${params.length}`;
    }

    if (filters.status) {
      params.push(filters.status);
      query += ` AND status = $${params.length}`;
    }

    query += ` ORDER BY start_time ASC`;

    const result = await pool.query(query, params);
    return result.rows;
  }

  async getAppointmentById(id: string): Promise<Appointment> {
    const result = await pool.query('SELECT * FROM appointment WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      throw new Error('Appointment not found');
    }

    return result.rows[0];
  }

  async updateAppointment(id: string, data: Partial<Appointment>, providerId: string): Promise<Appointment> {
    const fields = [];
    const values = [];
    let paramCount = 1;

    for (const [key, value] of Object.entries(data)) {
      fields.push(`${key} = $${paramCount}`);
      values.push(value);
      paramCount++;
    }

    values.push(id, providerId);

    const query = `
      UPDATE appointment
      SET ${fields.join(', ')}, updated_at = NOW()
      WHERE id = $${paramCount} AND provider_id = $${paramCount + 1}
      RETURNING *
    `;

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      throw new Error('Appointment not found or unauthorized');
    }

    return result.rows[0];
  }

  async updateAppointmentStatus(id: string, status: string, providerId: string): Promise<Appointment> {
    const result = await pool.query(
      `UPDATE appointment
       SET status = $1, updated_at = NOW()
       WHERE id = $2 AND provider_id = $3
       RETURNING *`,
      [status, id, providerId]
    );

    if (result.rows.length === 0) {
      throw new Error('Appointment not found or unauthorized');
    }

    return result.rows[0];
  }

  async assignTechnician(appointmentId: string, techId: string, providerId: string): Promise<Appointment> {
    const result = await pool.query(
      `UPDATE appointment
       SET assigned_tech_id = $1, updated_at = NOW()
       WHERE id = $2 AND provider_id = $3
       RETURNING *`,
      [techId, appointmentId, providerId]
    );

    if (result.rows.length === 0) {
      throw new Error('Appointment not found or unauthorized');
    }

    return result.rows[0];
  }

  async sendNotification(appointmentId: string, type: string, message: string | undefined, providerId: string): Promise<void> {
    // First verify the appointment belongs to the provider
    const appointment = await this.getAppointmentById(appointmentId);
    if (appointment.provider_id !== providerId) {
      throw new Error('Unauthorized');
    }

    // This would integrate with SMS/email service
    // For now, just log the notification
    await pool.query(
      `INSERT INTO appointment_notifications (appointment_id, type, message, sent_at)
       VALUES ($1, $2, $3, NOW())`,
      [appointmentId, type, message || '']
    );
  }

  async confirmAppointment(id: string, providerId: string): Promise<Appointment> {
    return this.updateAppointmentStatus(id, 'Confirmed', providerId);
  }

  async cancelAppointment(id: string, reason: string, providerId: string): Promise<Appointment> {
    const result = await pool.query(
      `UPDATE appointment
       SET status = 'Cancelled', notes = COALESCE(notes, '') || $1, updated_at = NOW()
       WHERE id = $2 AND provider_id = $3
       RETURNING *`,
      [`\nCancellation reason: ${reason}`, id, providerId]
    );

    if (result.rows.length === 0) {
      throw new Error('Appointment not found or unauthorized');
    }

    return result.rows[0];
  }

  async completeAppointment(id: string, providerId: string): Promise<Appointment> {
    return this.updateAppointmentStatus(id, 'Completed', providerId);
  }
}

export default new AppointmentService();
