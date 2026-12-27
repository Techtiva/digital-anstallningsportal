import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { invalidateCache, CACHE_KEYS } from '@/lib/cache';
import { hasFullAccess } from '@/lib/rbac';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!hasFullAccess(user.role)) return unauthorized('Åtkomst nekad');
    const { id } = await params;
    const { name, code, description, hoursPerWeek, active } = await req.json();
    if (!name?.trim()) return serverError('Namn är obligatoriskt');
    await pool.execute(
      'UPDATE fulltime_standards SET name=?, code=?, description=?, hours_per_week=?, active=? WHERE id=?',
      [name.trim(), code?.trim() || null, description?.trim() || null, hoursPerWeek ? Number(hoursPerWeek) : null, active ? 1 : 0, id]
    );
    await invalidateCache(CACHE_KEYS.fulltimeStandards);
    return success({ message: 'Uppdaterad' });
  } catch (error) {
    console.error('Error:', error);
    return serverError('Ett fel uppstod');
  }
}
