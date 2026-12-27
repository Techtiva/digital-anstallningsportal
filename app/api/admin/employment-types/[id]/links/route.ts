import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { hasFullAccess } from '@/lib/rbac';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * GET /api/admin/employment-types/[id]/links
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!hasFullAccess(user.role)) return unauthorized('Åtkomst nekad');

    const { id } = await params;

    const [[stRows], [lsoRows], [caRows]] = await Promise.all([
      pool.execute<RowDataPacket[]>(
        'SELECT salary_type_id FROM employment_type_salary_types WHERE employment_type_id = ?',
        [id]
      ),
      pool.execute<RowDataPacket[]>(
        'SELECT leave_salary_option_id FROM employment_type_leave_salary_options WHERE employment_type_id = ?',
        [id]
      ),
      pool.execute<RowDataPacket[]>(
        'SELECT collective_agreement_id FROM employment_type_collective_agreements WHERE employment_type_id = ?',
        [id]
      ),
    ]);

    return success({
      links: {
        salaryTypeIds: (stRows as RowDataPacket[]).map((r) => r.salary_type_id),
        leaveSalaryOptionIds: (lsoRows as RowDataPacket[]).map((r) => r.leave_salary_option_id),
        collectiveAgreementIds: (caRows as RowDataPacket[]).map((r) => r.collective_agreement_id),
      },
    });
  } catch (error) {
    console.error('Error fetching employment type links:', error);
    return serverError('Ett fel uppstod');
  }
}

/**
 * PUT /api/admin/employment-types/[id]/links
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const connection = await pool.getConnection();
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!hasFullAccess(user.role)) return unauthorized('Åtkomst nekad');

    const { id } = await params;
    const { salaryTypeIds, leaveSalaryOptionIds, collectiveAgreementIds } = (await req.json()) as {
      salaryTypeIds: number[];
      leaveSalaryOptionIds: number[];
      collectiveAgreementIds: number[];
    };

    await connection.beginTransaction();

    await connection.execute('DELETE FROM employment_type_salary_types WHERE employment_type_id = ?', [id]);
    await connection.execute('DELETE FROM employment_type_leave_salary_options WHERE employment_type_id = ?', [id]);
    await connection.execute('DELETE FROM employment_type_collective_agreements WHERE employment_type_id = ?', [id]);

    for (const stId of salaryTypeIds ?? []) {
      await connection.execute(
        'INSERT INTO employment_type_salary_types (employment_type_id, salary_type_id) VALUES (?, ?)',
        [id, stId]
      );
    }
    for (const lsoId of leaveSalaryOptionIds ?? []) {
      await connection.execute(
        'INSERT INTO employment_type_leave_salary_options (employment_type_id, leave_salary_option_id) VALUES (?, ?)',
        [id, lsoId]
      );
    }
    for (const caId of collectiveAgreementIds ?? []) {
      await connection.execute(
        'INSERT INTO employment_type_collective_agreements (employment_type_id, collective_agreement_id) VALUES (?, ?)',
        [id, caId]
      );
    }

    await connection.commit();
    return success({ message: 'Kopplingar sparade' });
  } catch (error) {
    await connection.rollback();
    console.error('Error saving employment type links:', error);
    return serverError('Ett fel uppstod');
  } finally {
    connection.release();
  }
}
