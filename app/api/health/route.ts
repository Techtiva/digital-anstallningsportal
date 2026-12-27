import pool from '@/lib/db';

export async function GET() {
  try {
    await pool.execute('SELECT 1');
    return Response.json({ status: 'ok' }, { status: 200 });
  } catch {
    return Response.json({ status: 'error', reason: 'database_unavailable' }, { status: 503 });
  }
}
