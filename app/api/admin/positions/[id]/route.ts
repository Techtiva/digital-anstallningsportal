import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { invalidateCache, CACHE_KEYS } from '@/lib/cache';
import { hasFullAccess } from '@/lib/rbac';
import type { RowDataPacket } from 'mysql2/promise';

function requireAdmin(role: unknown) {
  return !hasFullAccess(role as string);
}

/**
 * PUT /api/admin/positions/[id]
 * Uppdaterar en titels grundinfo
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (requireAdmin(user.role)) return unauthorized('Åtkomst nekad');

    const { id } = await params;
    const body = await req.json();
    const { name, positionCode, aidCode, description, qualifications, active } = body as {
      name: string;
      positionCode?: string;
      aidCode?: string;
      description?: string;
      qualifications?: string;
      active: boolean;
    };

    if (!name?.trim()) return serverError('Titelnamn är obligatoriskt');

    await pool.execute(
      `UPDATE positions
       SET name = ?, position_code = ?, aid_code = ?, description = ?, qualifications = ?, active = ?
       WHERE id = ?`,
      [
        name.trim(),
        positionCode?.trim() || null,
        aidCode?.trim() || null,
        description?.trim() || null,
        qualifications?.trim() || null,
        active ? 1 : 0,
        id,
      ]
    );

    await invalidateCache(CACHE_KEYS.positions);
    return success({ message: 'Titel uppdaterad' });
  } catch (error) {
    console.error('Error updating position:', error);
    return serverError('Ett fel uppstod vid uppdatering av titel');
  }
}

/**
 * DELETE /api/admin/positions/[id]
 * Avaktiverar en titel (soft delete)
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (requireAdmin(user.role)) return unauthorized('Åtkomst nekad');

    const { id } = await params;

    // Check if in use
    const [inUse] = await pool.execute<RowDataPacket[]>(
      'SELECT COUNT(*) as cnt FROM employment_details WHERE position_id = ?',
      [id]
    );
    if (Number(inUse[0].cnt) > 0) {
      // Soft delete – just deactivate
      await pool.execute('UPDATE positions SET active = FALSE WHERE id = ?', [id]);
      await invalidateCache(CACHE_KEYS.positions);
      return success({ message: 'Titel avaktiverad (används i befintliga ärenden)' });
    }

    await pool.execute('DELETE FROM positions WHERE id = ?', [id]);
    await invalidateCache(CACHE_KEYS.positions);
    return success({ message: 'Titel borttagen' });
  } catch (error) {
    console.error('Error deleting position:', error);
    return serverError('Ett fel uppstod vid borttagning av titel');
  }
}
