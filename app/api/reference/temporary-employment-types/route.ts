import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { withCache, CACHE_KEYS } from '@/lib/cache';
import type { RowDataPacket } from 'mysql2/promise';

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');

    const data = await withCache(CACHE_KEYS.temporaryEmploymentTypes, async () => {
      const [rows] = await pool.execute<RowDataPacket[]>(`
        SELECT id, name, code, description FROM temporary_employment_types
        WHERE active = TRUE ORDER BY name ASC
      `);
      return {
        temporaryEmploymentTypes: rows.map((row) => ({
          id: row.id,
          name: row.name,
          code: row.code,
          description: row.description,
        })),
      };
    });

    return success(data);
  } catch (error) {
    console.error('Error fetching temporary employment types:', error);
    return serverError('Ett fel uppstod vid hämtning av tidsbegränsade anställningsformer');
  }
}
