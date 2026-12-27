export const runtime = 'nodejs';

import type { NextRequest } from 'next/server';
import {
  getAuthenticatedUser,
  unauthorized,
  serverError,
  success,
} from '@/lib/api-auth';
import pool from '@/lib/db';
import { hasFullAccess } from '@/lib/rbac';
import type { RowDataPacket } from 'mysql2/promise';

type DashboardStatsRow = RowDataPacket & {
  ongoing: number | string | null;
  pending_signature: number | string | null;
  completed: number | string | null;
  cancelled: number | string | null;
  total: number | string | null;
};

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad för att se dashboard');

    let whereClause = 'WHERE 1=1';
    let params: (string | number)[] = [];

    if (!hasFullAccess(user.role)) {
      whereClause += ' AND (ec.created_by = ? OR ec.owner = ?)';
      params = [user.id, user.id];
    }

    const statsQuery = `
      SELECT
        COUNT(CASE WHEN cs.code = 'ONGOING' THEN 1 END) as ongoing,
        COUNT(CASE WHEN cs.code = 'PAUSED' THEN 1 END) as pending_signature,
        COUNT(CASE WHEN cs.code = 'COMPLETED' THEN 1 END) as completed,
        COUNT(CASE WHEN cs.code = 'CANCELLED' THEN 1 END) as cancelled,
        COUNT(*) as total
      FROM employment_cases_new ec
      LEFT JOIN case_statuses cs ON ec.status_id = cs.id
      ${whereClause}
    `;

    const [rows] = await pool.execute<DashboardStatsRow[]>(statsQuery, params);
    const stats = rows[0];

    return success({
      stats: {
        ongoing: Number(stats?.ongoing ?? 0),
        pendingSignature: Number(stats?.pending_signature ?? 0),
        completed: Number(stats?.completed ?? 0),
        cancelled: Number(stats?.cancelled ?? 0),
        total: Number(stats?.total ?? 0),
      },
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error instanceof Error ? error.message : error);
    return serverError('Ett fel uppstod vid hämtning av statistik');
  }
}
