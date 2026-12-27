import { success, serverError } from '@/lib/api-auth';
import pool from '@/lib/db';
import type { FAQ } from '@/types/faq';

export const dynamic = 'force-dynamic';

/**
 * GET /api/faq
 * Hämtar alla aktiva FAQ-frågor sorterade efter display_order
 */
export async function GET() {
  try {
    const [rows] = await pool.execute(
      `SELECT id, question, answer, display_order, is_active, created_at, updated_at
       FROM faq
       WHERE is_active = TRUE
       ORDER BY display_order ASC`
    );

    const faqs = rows as FAQ[];

    return success({ faqs });
  } catch (error) {
    console.error('Error fetching FAQs:', error);
    return serverError('Ett fel uppstod vid hämtning av vanliga frågor');
  }
}
