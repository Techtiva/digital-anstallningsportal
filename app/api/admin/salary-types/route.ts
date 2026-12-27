import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { invalidateCache, CACHE_KEYS } from '@/lib/cache';
import { hasFullAccess } from '@/lib/rbac';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

/**
 * GET /api/admin/salary-types
 * Hämtar alla löneformer med antal kopplade regelverk
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!hasFullAccess(user.role)) return unauthorized('Åtkomst nekad');

    const [rows] = await pool.execute<RowDataPacket[]>(`
      SELECT
        st.id,
        st.name,
        st.code,
        st.description,
        st.active,
        (SELECT COUNT(*) FROM salary_type_regulations WHERE salary_type_id = st.id) AS regulation_count
      FROM salary_types st
      ORDER BY st.name ASC
    `);

    return success({
      salaryTypes: rows.map((r) => ({
        id: r.id,
        name: r.name,
        code: r.code,
        description: r.description,
        active: Boolean(r.active),
        regulationCount: Number(r.regulation_count),
      })),
    });
  } catch (error) {
    console.error('Error fetching admin salary types:', error);
    return serverError('Ett fel uppstod');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!hasFullAccess(user.role)) return unauthorized('Åtkomst nekad');
    const { name, code, description, active } = await req.json();
    if (!name?.trim()) return serverError('Namn är obligatoriskt');
    const [result] = await pool.execute<ResultSetHeader>(
      'INSERT INTO salary_types (name, code, description, active) VALUES (?, ?, ?, ?)',
      [name.trim(), code?.trim() || null, description?.trim() || null, active !== false ? 1 : 0]
    );
    await invalidateCache(CACHE_KEYS.salaryTypes);
    return success({ id: (result as ResultSetHeader).insertId });
  } catch (error) {
    console.error(error);
    return serverError('Ett fel uppstod');
  }
}
