import type { NextRequest } from 'next/server';
import { badRequest, serverError } from '@/lib/api-auth';
import pool from '@/lib/db';
import { groupList } from '@/lib/directory/roles';
import { requireSystemAdmin } from '@/lib/settings/http';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * GET /api/admin/system/roles
 * Roller med sina grupper (för automatisk rolltilldelning) och antal användare
 */
export async function GET(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  try {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT r.id, r.name, r.description, r.priority, r.idp_groups,
              (SELECT COUNT(*) FROM users u WHERE u.role_id = r.id) AS users
       FROM roles r ORDER BY r.priority DESC, r.name`
    );
    return Response.json({
      roles: rows.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        priority: r.priority,
        groups: groupList(r.idp_groups as string | null),
        users: Number(r.users),
      })),
    });
  } catch (error) {
    console.error('Error reading roles:', error);
    return serverError('Kunde inte läsa roller');
  }
}

/**
 * PUT /api/admin/system/roles
 * Body: { roles: [{ id, groups: string[] }] } – ersätter grupplistan per roll
 */
export async function PUT(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  try {
    const body = (await req.json()) as { roles?: { id: number; groups: string[] }[] };
    if (!Array.isArray(body.roles)) return badRequest('roles saknas');
    for (const role of body.roles) {
      const groups = (role.groups ?? []).map((g) => String(g).trim()).filter(Boolean);
      if (groups.some((g) => g.includes(';')))
        return badRequest('Ett gruppnamn får inte innehålla ;');
      await pool.execute('UPDATE roles SET idp_groups = ? WHERE id = ?', [
        groups.length ? groups.join(';') : null,
        role.id,
      ]);
    }
    console.warn(`Role group mapping changed by ${auth.user.email}`);
    return GET(req);
  } catch (error) {
    console.error('Error saving roles:', error);
    return serverError('Kunde inte spara roller');
  }
}
