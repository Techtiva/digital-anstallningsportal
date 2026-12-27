import type { NextRequest } from 'next/server';
import { success, serverError } from '@/lib/api-auth';
import pool from '@/lib/db';
import { withCache, CACHE_KEYS } from '@/lib/cache';
import type { RowDataPacket } from 'mysql2/promise';

export async function GET(req: NextRequest) {
  try {
    const employmentFormCode = req.nextUrl.searchParams.get('employmentFormCode');
    const cacheKey = CACHE_KEYS.employmentSubtypes(employmentFormCode);

    const data = await withCache(cacheKey, async () => {
      let query =
        'SELECT id, employment_form_code, code, name, description FROM employment_subtypes WHERE active = TRUE';
      const params: string[] = [];

      if (employmentFormCode) {
        query += ' AND employment_form_code = ?';
        params.push(employmentFormCode);
      }

      query += ' ORDER BY name';
      const [rows] = await pool.execute<RowDataPacket[]>(query, params);
      return { employmentSubtypes: rows };
    });

    return success(data);
  } catch (error) {
    console.error('Error fetching employment subtypes:', error);
    return serverError('Ett fel uppstod vid hämtning av anställningstyper');
  }
}
