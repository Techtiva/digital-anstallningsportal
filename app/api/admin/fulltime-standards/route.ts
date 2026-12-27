import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { invalidateCache, CACHE_KEYS } from '@/lib/cache';
import { hasFullAccess } from '@/lib/rbac';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!hasFullAccess(user.role)) return unauthorized('Åtkomst nekad');

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT id, name, code, description, hours_per_week, active FROM fulltime_standards ORDER BY name ASC'
    );

    return success({
      fulltimeStandards: rows.map((r) => ({
        id: r.id,
        name: r.name,
        code: r.code,
        description: r.description,
        hoursPerWeek: r.hours_per_week,
        active: Boolean(r.active),
      })),
    });
  } catch (error) {
    console.error('Error:', error);
    return serverError('Ett fel uppstod');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!hasFullAccess(user.role)) return unauthorized('Åtkomst nekad');
    const { name, code, description, hoursPerWeek, active } = await req.json();
    if (!name?.trim()) return serverError('Namn är obligatoriskt');
    const [result] = await pool.execute<ResultSetHeader>(
      'INSERT INTO fulltime_standards (name, code, description, hours_per_week, active) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), code?.trim() || null, description?.trim() || null, hoursPerWeek ? Number(hoursPerWeek) : null, active !== false ? 1 : 0]
    );
    await invalidateCache(CACHE_KEYS.fulltimeStandards);
    return success({ id: (result as ResultSetHeader).insertId });
  } catch (error) {
    console.error('Error:', error);
    return serverError('Ett fel uppstod');
  }
}
