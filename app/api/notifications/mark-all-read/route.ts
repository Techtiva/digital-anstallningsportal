import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';

/**
 * POST /api/notifications/mark-all-read
 * Markera alla notifikationer som lästa för inloggad användare
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad');
    }

    const connection = await pool.getConnection();
    try {
      await connection.execute(
        'UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE user_id = ? AND is_read = FALSE',
        [user.id]
      );

      return success({ message: 'Alla notifikationer markerade som lästa' });
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    return serverError('Ett fel uppstod vid markering av notifikationer');
  }
}
