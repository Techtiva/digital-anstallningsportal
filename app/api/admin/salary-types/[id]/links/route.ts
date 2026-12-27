import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { hasFullAccess } from '@/lib/rbac';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * GET /api/admin/salary-types/[id]/links
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!hasFullAccess(user.role)) return unauthorized('Åtkomst nekad');

    const { id } = await params;
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT regulation_id FROM salary_type_regulations WHERE salary_type_id = ?',
      [id]
    );

    return success({
      links: { regulationIds: (rows as RowDataPacket[]).map((r) => r.regulation_id) },
    });
  } catch (error) {
    console.error('Error fetching salary type links:', error);
    return serverError('Ett fel uppstod');
  }
}

/**
 * PUT /api/admin/salary-types/[id]/links
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const connection = await pool.getConnection();
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!hasFullAccess(user.role)) return unauthorized('Åtkomst nekad');

    const { id } = await params;
    const { regulationIds } = (await req.json()) as { regulationIds: number[] };

    await connection.beginTransaction();
    await connection.execute('DELETE FROM salary_type_regulations WHERE salary_type_id = ?', [id]);
    for (const regId of regulationIds ?? []) {
      await connection.execute(
        'INSERT INTO salary_type_regulations (salary_type_id, regulation_id) VALUES (?, ?)',
        [id, regId]
      );
    }
    await connection.commit();
    return success({ message: 'Kopplingar sparade' });
  } catch (error) {
    await connection.rollback();
    console.error('Error saving salary type links:', error);
    return serverError('Ett fel uppstod');
  } finally {
    connection.release();
  }
}
