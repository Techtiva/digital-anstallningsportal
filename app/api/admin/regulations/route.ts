import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { invalidateCache, CACHE_KEYS } from '@/lib/cache';
import { hasFullAccess } from '@/lib/rbac';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

/**
 * GET /api/admin/regulations
 * Hämtar alla regelverk med antal kopplade heltidsmått
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!hasFullAccess(user.role)) return unauthorized('Åtkomst nekad');

    const [rows] = await pool.execute<RowDataPacket[]>(`
      SELECT
        r.id,
        r.name,
        r.code,
        r.description,
        r.active,
        (SELECT COUNT(*) FROM regulation_fulltime_standards WHERE regulation_id = r.id) AS fulltime_standard_count
      FROM regulations r
      ORDER BY r.name ASC
    `);

    return success({
      regulations: rows.map((r) => ({
        id: r.id,
        name: r.name,
        code: r.code,
        description: r.description,
        active: Boolean(r.active),
        fulltimeStandardCount: Number(r.fulltime_standard_count),
      })),
    });
  } catch (error) {
    console.error('Error fetching admin regulations:', error);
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
      'INSERT INTO regulations (name, code, description, active) VALUES (?, ?, ?, ?)',
      [name.trim(), code?.trim() || null, description?.trim() || null, active !== false ? 1 : 0]
    );
    await invalidateCache(CACHE_KEYS.regulations);
    return success({ id: (result as ResultSetHeader).insertId });
  } catch (error) {
    console.error(error);
    return serverError('Ett fel uppstod');
  }
}
