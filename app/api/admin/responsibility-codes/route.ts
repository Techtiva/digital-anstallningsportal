import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { hasFullAccess } from '@/lib/rbac';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * GET /api/admin/responsibility-codes
 * Hämtar ALLA ansvarskoder (inte filtrerat per användare) för admin-bruk
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!hasFullAccess(user.role)) return unauthorized('Åtkomst nekad');

    const [rows] = await pool.execute<RowDataPacket[]>(`
      SELECT id, responsibility_code AS code, description
      FROM responsibility_codes
      WHERE active = TRUE
      ORDER BY responsibility_code ASC
    `);

    return success({
      responsibilityCodes: rows.map((r) => ({
        id: r.id,
        code: r.code,
        description: r.description,
        displayName: r.code + (r.description ? ` – ${r.description}` : ''),
      })),
    });
  } catch (error) {
    console.error('Error fetching all responsibility codes:', error);
    return serverError('Ett fel uppstod vid hämtning av ansvarskoder');
  }
}
