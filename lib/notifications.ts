import pool from './db';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';

export type NotificationType =
  | 'CASE_CREATED'
  | 'CASE_UPDATED'
  | 'CASE_SIGNED'
  | 'CASE_DELETED'
  | 'CASE_CREATED_BY_ADMIN'
  | 'CASE_ASSIGNED'
  | 'CASE_COMMENT_ADDED'
  | 'CASE_STATUS_CHANGED';

interface CreateNotificationParams {
  userId: string;
  caseId?: number;
  type: NotificationType;
  title: string;
  message: string;
}

/**
 * Skapar en ny notifikation
 */
export async function createNotification(params: CreateNotificationParams): Promise<number> {
  const { userId, caseId, type, title, message } = params;

  const connection = await pool.getConnection();
  try {
    const [result] = await connection.execute<ResultSetHeader>(
      `INSERT INTO notifications (user_id, case_id, type, title, message, created_at)
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [userId, caseId ?? null, type, title, message]
    );

    return result.insertId;
  } finally {
    connection.release();
  }
}

/**
 * Skapar notifikationer för flera användare
 */
export async function createNotificationsForUsers(
  userIds: string[],
  params: Omit<CreateNotificationParams, 'userId'>
): Promise<void> {
  if (userIds.length === 0) return;

  const { caseId, type, title, message } = params;
  const connection = await pool.getConnection();

  try {
    const values = userIds.map((userId) => [userId, caseId ?? null, type, title, message]);
    const placeholders = values.map(() => '(?, ?, ?, ?, ?, NOW())').join(', ');
    const flatValues = values.flat();

    await connection.execute(
      `INSERT INTO notifications (user_id, case_id, type, title, message, created_at)
       VALUES ${placeholders}`,
      flatValues
    );
  } finally {
    connection.release();
  }
}

/**
 * Hämtar alla användare som ska notifieras för ett ärende
 * (t.ex. ägare, administratörer, etc.)
 */
export async function getUsersToNotify(caseId: number, excludeUserId?: string): Promise<string[]> {
  const connection = await pool.getConnection();
  try {
    // Hämta case owner
    const [caseRows] = await connection.execute<RowDataPacket[]>(
      'SELECT owner FROM employment_cases_new WHERE id = ?',
      [caseId]
    );

    if (caseRows.length === 0) return [];

    const userIds: Set<string> = new Set();

    // Lägg till case owner
    if (caseRows[0].owner) {
      userIds.add(caseRows[0].owner as string);
    }

    // Lägg till alla användare med full behörighet (SystemAdmin och HR)
    const [adminRows] = await connection.execute<RowDataPacket[]>(
      "SELECT u.id FROM users u JOIN roles r ON u.role_id = r.id WHERE r.name IN ('SystemAdmin', 'HR')"
    );
    adminRows.forEach((row) => userIds.add(row.id as string));

    // Ta bort användaren som utförde åtgärden (om specificerat)
    if (excludeUserId) {
      userIds.delete(excludeUserId);
    }

    return Array.from(userIds);
  } finally {
    connection.release();
  }
}
