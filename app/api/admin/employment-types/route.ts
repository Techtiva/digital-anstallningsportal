import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { invalidateCache, CACHE_KEYS } from '@/lib/cache';
import { hasFullAccess } from '@/lib/rbac';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

/**
 * GET /api/admin/employment-types
 * Hämtar alla anställningsformer med länkräkningar
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!hasFullAccess(user.role)) return unauthorized('Åtkomst nekad');

    const [rows] = await pool.execute<RowDataPacket[]>(`
      SELECT
        et.id,
        et.name,
        et.code,
        et.description,
        et.active,
        (SELECT COUNT(*) FROM employment_type_salary_types WHERE employment_type_id = et.id) AS salary_type_count,
        (SELECT COUNT(*) FROM employment_type_leave_salary_options WHERE employment_type_id = et.id) AS leave_option_count,
        (SELECT COUNT(*) FROM employment_type_collective_agreements WHERE employment_type_id = et.id) AS collective_agreement_count
      FROM case_employment_forms et
      ORDER BY et.name ASC
    `);

    return success({
      employmentTypes: rows.map((r) => ({
        id: r.id,
        name: r.name,
        code: r.code,
        description: r.description,
        active: Boolean(r.active),
        salaryTypeCount: Number(r.salary_type_count),
        leaveOptionCount: Number(r.leave_option_count),
        collectiveAgreementCount: Number(r.collective_agreement_count),
      })),
    });
  } catch (error) {
    console.error('Error fetching admin employment types:', error);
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
      'INSERT INTO case_employment_forms (name, code, description, active) VALUES (?, ?, ?, ?)',
      [name.trim(), code?.trim() || null, description?.trim() || null, active !== false ? 1 : 0]
    );
    await invalidateCache(CACHE_KEYS.employmentTypes);
    return success({ id: (result as ResultSetHeader).insertId });
  } catch (error) {
    console.error(error);
    return serverError('Ett fel uppstod');
  }
}
