import type { NextRequest } from 'next/server';
import { success, serverError } from '@/lib/api-auth';
import pool from '@/lib/db';
import { withCache, CACHE_KEYS } from '@/lib/cache';
import type { RowDataPacket } from 'mysql2/promise';

export async function GET(_req: NextRequest) {
  try {
    const data = await withCache(CACHE_KEYS.salarySupplementNotes, async () => {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, code, name, description FROM salary_supplement_notes WHERE active = TRUE ORDER BY name'
      );
      return { salarySupplementNotes: rows };
    });

    return success(data);
  } catch (error) {
    console.error('Error fetching salary supplement notes:', error);
    return serverError('Ett fel uppstod vid hämtning av lönetilläggsanteckningar');
  }
}
