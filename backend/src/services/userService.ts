import { AppUser } from '../types';
import pool from '../config/database';
import bcrypt from 'bcrypt';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';

class UserService {
  async getUserById(id: string): Promise<AppUser> {
    const result = await pool.query('SELECT * FROM app_user WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      throw new Error('User not found');
    }

    return result.rows[0];
  }

  async updateUser(id: string, data: Partial<AppUser>): Promise<AppUser> {
    const fields = [];
    const values = [];
    let paramCount = 1;

    for (const [key, value] of Object.entries(data)) {
      if (key !== 'password_hash') {
        fields.push(`${key} = $${paramCount}`);
        values.push(value);
        paramCount++;
      }
    }

    values.push(id);

    const query = `
      UPDATE app_user
      SET ${fields.join(', ')}, updated_at = NOW()
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      throw new Error('User not found');
    }

    return result.rows[0];
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.getUserById(userId);

    const isValid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isValid) {
      throw new Error('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await pool.query(
      'UPDATE app_user SET password_hash = $1, updated_at = NOW() WHERE id = $2',
      [hashedPassword, userId]
    );
  }

  async setup2FA(userId: string): Promise<{ qrCode: string; secret: string }> {
    const user = await this.getUserById(userId);

    const secret = speakeasy.generateSecret({
      name: `LocalFix.ai (${user.email})`,
      issuer: 'LocalFix.ai',
    });

    // Store the secret (temporarily until verified)
    await pool.query(
      `INSERT INTO user_2fa_temp (user_id, secret, created_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (user_id) DO UPDATE SET secret = $2, created_at = NOW()`,
      [userId, secret.base32]
    );

    const qrCode = await QRCode.toDataURL(secret.otpauth_url!);

    return {
      qrCode,
      secret: secret.base32,
    };
  }

  async verify2FA(userId: string, token: string): Promise<{ success: boolean }> {
    const result = await pool.query(
      'SELECT secret FROM user_2fa_temp WHERE user_id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      throw new Error('2FA setup not initiated');
    }

    const secret = result.rows[0].secret;

    const verified = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
    });

    if (!verified) {
      throw new Error('Invalid 2FA token');
    }

    // Move to permanent storage
    await pool.query(
      `INSERT INTO user_2fa (user_id, secret, enabled, created_at)
       VALUES ($1, $2, true, NOW())
       ON CONFLICT (user_id) DO UPDATE SET secret = $2, enabled = true`,
      [userId, secret]
    );

    // Remove from temp
    await pool.query('DELETE FROM user_2fa_temp WHERE user_id = $1', [userId]);

    return { success: true };
  }

  async disable2FA(userId: string): Promise<void> {
    await pool.query(
      'UPDATE user_2fa SET enabled = false WHERE user_id = $1',
      [userId]
    );
  }

  async getPreferences(userId: string): Promise<any> {
    const result = await pool.query(
      'SELECT * FROM user_preferences WHERE user_id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      // Return defaults
      return {
        email: true,
        sms: true,
        webhookUrl: '',
      };
    }

    return result.rows[0];
  }

  async updatePreferences(userId: string, preferences: any): Promise<any> {
    const result = await pool.query(
      `INSERT INTO user_preferences (user_id, email, sms, webhook_url, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (user_id) DO UPDATE
       SET email = $2, sms = $3, webhook_url = $4, updated_at = NOW()
       RETURNING *`,
      [userId, preferences.email, preferences.sms, preferences.webhookUrl || '']
    );

    return result.rows[0];
  }
}

export default new UserService();
