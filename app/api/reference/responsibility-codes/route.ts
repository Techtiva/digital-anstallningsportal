import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { withCache, CACHE_KEYS } from '@/lib/cache';
import type { RowDataPacket } from 'mysql2/promise';

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');

    // Responsibility codes are user-specific — cache per user ID
    const data = await withCache(CACHE_KEYS.responsibilityCodes(user.id), async () => {
      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT id, responsibility_code as code, description
         FROM responsibility_codes
         WHERE user_id = ? AND active = TRUE
         ORDER BY responsibility_code ASC`,
        [user.id]
      );
      return {
        responsibilityCodes: rows.map((row) => ({
          id: row.id,
          code: row.code,
          description: row.description,
          displayName: row.code + (row.description ? ` - ${row.description}` : ''),
        })),
      };
    });

    return success(data);
  } catch (error) {
    console.error('Error fetching responsibility codes:', error);
    return serverError('Ett fel uppstod vid hämtning av ansvarskoder');
  }
}
