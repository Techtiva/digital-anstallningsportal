import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import type { Notification } from '@/types/notifications';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * GET /api/notifications
 * Hämtar alla notifikationer för inloggad användare
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad');
    }

    const { searchParams } = new URL(req.url);
    const unreadOnly = searchParams.get('unreadOnly') === 'true';
    const limit = parseInt(searchParams.get('limit') ?? '50');
    const offset = parseInt(searchParams.get('offset') ?? '0');

    const connection = await pool.getConnection();
    try {
      let query = `
        SELECT
          n.id,
          n.case_id,
          n.type,
          n.title,
          n.message,
          n.is_read,
          n.created_at,
          n.read_at,
          ec.case_number
        FROM notifications n
        LEFT JOIN employment_cases_new ec ON n.case_id = ec.id
        WHERE n.user_id = ?
      `;

      const params: (string | number)[] = [user.id];

      if (unreadOnly) {
        query += ' AND n.is_read = FALSE';
      }

      query += ' ORDER BY n.created_at DESC LIMIT ? OFFSET ?';
      params.push(limit, offset);

      const [rows] = await connection.execute<RowDataPacket[]>(query, params);

      // Hämta antal olästa notifikationer
      const [countRows] = await connection.execute<RowDataPacket[]>(
        'SELECT COUNT(*) as unread_count FROM notifications WHERE user_id = ? AND is_read = FALSE',
        [user.id]
      );

      const notifications = rows as Notification[];
      const unreadCount = countRows[0].unread_count as number;

      return success({
        notifications,
        unreadCount,
      });
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return serverError('Ett fel uppstod vid hämtning av notifikationer');
  }
}
