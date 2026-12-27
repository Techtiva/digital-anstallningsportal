import type { NextRequest } from 'next/server';
import {
  getAuthenticatedUser,
  unauthorized,
  forbidden,
  notFound,
  serverError,
  success,
} from '@/lib/api-auth';
import pool from '@/lib/db';
import type { RowDataPacket } from 'mysql2/promise';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/notifications/[id]/read
 * Markera en notifikation som läst
 */
export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const { id: notificationId } = await context.params;
    const user = await getAuthenticatedUser(req);

    if (!user) {
      return unauthorized('Du måste vara inloggad');
    }

    const connection = await pool.getConnection();
    try {
      // Kontrollera att notifikationen finns och tillhör användaren
      const [rows] = await connection.execute<RowDataPacket[]>(
        'SELECT id, user_id, is_read FROM notifications WHERE id = ?',
        [notificationId]
      );

      if (rows.length === 0) {
        return notFound('Notifikationen kunde inte hittas');
      }

      if (rows[0].user_id !== user.id) {
        return forbidden('Du har inte behörighet att markera denna notifikation');
      }

      // Markera som läst
      await connection.execute(
        'UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE id = ?',
        [notificationId]
      );

      return success({ message: 'Notifikation markerad som läst' });
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Error marking notification as read:', error);
    return serverError('Ett fel uppstod vid markering av notifikation');
  }
}

/**
 * DELETE /api/notifications/[id]/read
 * Ta bort en notifikation
 */
export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const { id: notificationId } = await context.params;
    const user = await getAuthenticatedUser(req);

    if (!user) {
      return unauthorized('Du måste vara inloggad');
    }

    const connection = await pool.getConnection();
    try {
      // Kontrollera att notifikationen finns och tillhör användaren
      const [rows] = await connection.execute<RowDataPacket[]>(
        'SELECT id, user_id FROM notifications WHERE id = ?',
        [notificationId]
      );

      if (rows.length === 0) {
        return notFound('Notifikationen kunde inte hittas');
      }

      if (rows[0].user_id !== user.id) {
        return forbidden('Du har inte behörighet att ta bort denna notifikation');
      }

      // Ta bort notifikationen
      await connection.execute('DELETE FROM notifications WHERE id = ?', [notificationId]);

      return success({ message: 'Notifikation borttagen' });
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Error deleting notification:', error);
    return serverError('Ett fel uppstod vid borttagning av notifikation');
  }
}
