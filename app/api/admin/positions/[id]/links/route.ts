import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { hasFullAccess } from '@/lib/rbac';
import type { RowDataPacket } from 'mysql2/promise';

function requireAdmin(role: unknown) {
  return !hasFullAccess(role as string);
}

/**
 * GET /api/admin/positions/[id]/links
 * Hämtar alla kopplade IDs för en titel
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (requireAdmin(user.role)) return unauthorized('Åtkomst nekad');

    const { id } = await params;

    const [[rcRows], [etRows], [regRows]] = await Promise.all([
      pool.execute<RowDataPacket[]>(
        'SELECT responsibility_code_id FROM position_responsibility_codes WHERE position_id = ?',
        [id]
      ),
      pool.execute<RowDataPacket[]>(
        'SELECT employment_type_id FROM position_employment_types WHERE position_id = ?',
        [id]
      ),
      pool.execute<RowDataPacket[]>(
        'SELECT regulation_id FROM position_regulations WHERE position_id = ?',
        [id]
      ),
    ]);

    return success({
      links: {
        responsibilityCodeIds: (rcRows as RowDataPacket[]).map((r) => r.responsibility_code_id),
        employmentTypeIds: (etRows as RowDataPacket[]).map((r) => r.employment_type_id),
        regulationIds: (regRows as RowDataPacket[]).map((r) => r.regulation_id),
      },
    });
  } catch (error) {
    console.error('Error fetching position links:', error);
    return serverError('Ett fel uppstod vid hämtning av kopplingar');
  }
}

/**
 * PUT /api/admin/positions/[id]/links
 * Ersätter alla kopplingar för en titel
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const connection = await pool.getConnection();
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (requireAdmin(user.role)) return unauthorized('Åtkomst nekad');

    const { id } = await params;
    const { responsibilityCodeIds, employmentTypeIds, regulationIds } = (await req.json()) as {
      responsibilityCodeIds: number[];
      employmentTypeIds: number[];
      regulationIds: number[];
    };

    await connection.beginTransaction();

    // Replace all links
    await connection.execute('DELETE FROM position_responsibility_codes WHERE position_id = ?', [id]);
    await connection.execute('DELETE FROM position_employment_types WHERE position_id = ?', [id]);
    await connection.execute('DELETE FROM position_regulations WHERE position_id = ?', [id]);

    for (const rcId of responsibilityCodeIds ?? []) {
      await connection.execute(
        'INSERT INTO position_responsibility_codes (position_id, responsibility_code_id) VALUES (?, ?)',
        [id, rcId]
      );
    }
    for (const etId of employmentTypeIds ?? []) {
      await connection.execute(
        'INSERT INTO position_employment_types (position_id, employment_type_id) VALUES (?, ?)',
        [id, etId]
      );
    }
    for (const regId of regulationIds ?? []) {
      await connection.execute(
        'INSERT INTO position_regulations (position_id, regulation_id) VALUES (?, ?)',
        [id, regId]
      );
    }

    await connection.commit();
    return success({ message: 'Kopplingar sparade' });
  } catch (error) {
    await connection.rollback();
    console.error('Error saving position links:', error);
    return serverError('Ett fel uppstod vid sparning av kopplingar');
  } finally {
    connection.release();
  }
}
