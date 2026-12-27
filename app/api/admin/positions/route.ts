import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { invalidateCache, CACHE_KEYS } from '@/lib/cache';
import { hasFullAccess } from '@/lib/rbac';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

function requireAdmin(role: unknown) {
  return !hasFullAccess(role as string);
}

/**
 * GET /api/admin/positions
 * Hämtar alla titlar med länkräkningar
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (requireAdmin(user.role)) return unauthorized('Åtkomst nekad');

    const [rows] = await pool.execute<RowDataPacket[]>(`
      SELECT
        p.id,
        p.name,
        p.position_code,
        p.aid_code,
        p.description,
        p.qualifications,
        p.active,
        (SELECT COUNT(*) FROM position_responsibility_codes WHERE position_id = p.id) AS responsibility_code_count,
        (SELECT COUNT(*) FROM position_employment_types WHERE position_id = p.id) AS employment_type_count,
        (SELECT COUNT(*) FROM position_regulations WHERE position_id = p.id) AS regulation_count
      FROM positions p
      ORDER BY p.name ASC
    `);

    return success({
      positions: rows.map((r) => ({
        id: r.id,
        name: r.name,
        positionCode: r.position_code,
        aidCode: r.aid_code,
        description: r.description,
        qualifications: r.qualifications,
        active: Boolean(r.active),
        responsibilityCodeCount: Number(r.responsibility_code_count),
        employmentTypeCount: Number(r.employment_type_count),
        regulationCount: Number(r.regulation_count),
      })),
    });
  } catch (error) {
    console.error('Error fetching admin positions:', error);
    return serverError('Ett fel uppstod vid hämtning av titlar');
  }
}

/**
 * POST /api/admin/positions
 * Skapar en ny titel
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (requireAdmin(user.role)) return unauthorized('Åtkomst nekad');

    const body = await req.json();
    const { name, positionCode, aidCode, description, qualifications } = body as {
      name: string;
      positionCode?: string;
      aidCode?: string;
      description?: string;
      qualifications?: string;
    };

    if (!name?.trim()) return serverError('Titelnamn är obligatoriskt');

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO positions (name, position_code, aid_code, description, qualifications, active)
       VALUES (?, ?, ?, ?, ?, TRUE)`,
      [
        name.trim(),
        positionCode?.trim() || null,
        aidCode?.trim() || null,
        description?.trim() || null,
        qualifications?.trim() || null,
      ]
    );

    await invalidateCache(CACHE_KEYS.positions);
    return success({ id: result.insertId, message: 'Titel skapad' });
  } catch (error) {
    console.error('Error creating position:', error);
    return serverError('Ett fel uppstod vid skapande av titel');
  }
}
