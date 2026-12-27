import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { withCache, CACHE_KEYS } from '@/lib/cache';
import type { RowDataPacket } from 'mysql2/promise';

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');

    const data = await withCache(CACHE_KEYS.positions, async () => {
      const [rows] = await pool.execute<RowDataPacket[]>(`
        SELECT id, name, position_code, aid_code, description, qualifications
        FROM positions WHERE active = TRUE ORDER BY name ASC
      `);
      return {
        positions: rows.map((row) => ({
          id: row.id,
          name: row.name,
          positionCode: row.position_code,
          aidCode: row.aid_code,
          description: row.description,
          qualifications: row.qualifications,
        })),
      };
    });

    return success(data);
  } catch (error) {
    console.error('Error fetching positions:', error);
    return serverError('Ett fel uppstod vid hämtning av befattningar');
  }
}
