import type { DbUserSettings } from '@/types/settings';
import pool from './db';
import type { RowDataPacket } from 'mysql2/promise';

// Re-export for backward compatibility
export type UserSettings = DbUserSettings;

/**
 * Hämtar användarinställningar
 * Skapar default-inställningar om de inte finns
 */
export async function getUserSettings(userId: string): Promise<UserSettings> {
  const query = `SELECT * FROM user_settings WHERE user_id = ?`;
  let [rows] = await pool.execute<RowDataPacket[]>(query, [userId]);

  if (rows.length === 0) {
    // Skapa default-inställningar
    await createDefaultSettings(userId);
    [rows] = await pool.execute<RowDataPacket[]>(query, [userId]);
  }

  return rows[0] as UserSettings;
}

/**
 * Skapar default-inställningar för en ny användare
 */
export async function createDefaultSettings(userId: string): Promise<void> {
  const query = `
    INSERT INTO user_settings (
      user_id,
      notifications_system,
      notifications_email,
      notifications_sms
    ) VALUES (?, TRUE, TRUE, FALSE)
  `;

  await pool.execute(query, [userId]);
}

/**
 * Uppdaterar användarinställningar
 */
export async function updateUserSettings(
  userId: string,
  settings: Partial<UserSettings>
): Promise<void> {
  const fields: string[] = [];
  const values: (string | number | boolean | null)[] = [];

  // Bygg dynamisk UPDATE query
  const updateableFields: (keyof UserSettings)[] = [
    'notifications_system',
    'notifications_email',
    'notifications_sms',
    'notification_email',
    'notification_phone',
    'language',
    'theme',
  ];

  for (const field of updateableFields) {
    if (settings[field] !== undefined) {
      fields.push(`${field} = ?`);
      values.push(settings[field] as string | number | boolean | null);
    }
  }

  if (fields.length === 0) return;

  values.push(userId);
  const query = `UPDATE user_settings SET ${fields.join(', ')} WHERE user_id = ?`;

  await pool.execute(query, values);
}

/**
 * Validerar email-format
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validerar telefonnummer (svensk format)
 */
export function isValidPhoneNumber(phone: string): boolean {
  // Accepterar format som: 0701234567, +46701234567, 070-123 45 67
  const phoneRegex = /^(\+46|0)[1-9]\d{1,2}[-\s]?\d{2,3}[-\s]?\d{2}[-\s]?\d{2}$/;
  return phoneRegex.test(phone.replace(/\s/g, ''));
}
