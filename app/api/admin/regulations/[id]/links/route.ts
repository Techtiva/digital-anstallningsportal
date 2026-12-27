import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { hasFullAccess } from '@/lib/rbac';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * GET /api/admin/regulations/[id]/links
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!hasFullAccess(user.role)) return unauthorized('Åtkomst nekad');

    const { id } = await params;
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT fulltime_standard_id FROM regulation_fulltime_standards WHERE regulation_id = ?',
      [id]
    );

    return success({
      links: { fulltimeStandardIds: (rows as RowDataPacket[]).map((r) => r.fulltime_standard_id) },
    });
  } catch (error) {
    console.error('Error fetching regulation links:', error);
    return serverError('Ett fel uppstod');
  }
}

/**
 * PUT /api/admin/regulations/[id]/links
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const connection = await pool.getConnection();
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!hasFullAccess(user.role)) return unauthorized('Åtkomst nekad');

    const { id } = await params;
    const { fulltimeStandardIds } = (await req.json()) as { fulltimeStandardIds: number[] };

    await connection.beginTransaction();
    await connection.execute('DELETE FROM regulation_fulltime_standards WHERE regulation_id = ?', [id]);
    for (const ftsId of fulltimeStandardIds ?? []) {
      await connection.execute(
        'INSERT INTO regulation_fulltime_standards (regulation_id, fulltime_standard_id) VALUES (?, ?)',
        [id, ftsId]
      );
    }
    await connection.commit();
    return success({ message: 'Kopplingar sparade' });
  } catch (error) {
    await connection.rollback();
    console.error('Error saving regulation links:', error);
    return serverError('Ett fel uppstod');
  } finally {
    connection.release();
  }
}
