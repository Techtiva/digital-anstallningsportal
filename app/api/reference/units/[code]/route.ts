import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, serverError, success, unauthorized } from '@/lib/api-auth';
import { withCache, CACHE_KEYS } from '@/lib/cache';
import pool from '@/lib/db';
import { formatUnit, lookupUnitName } from '@/lib/units';

interface Params { code: string }

/**
 * GET /api/reference/units/[code]
 * Enheten för en ansvarskod: namnet och etiketten som sparas på ärendet ("1000 - Kommunledning").
 * Den inloggades egen kod går först (samma regel som när ärendet sparas).
 */
export async function GET(req: NextRequest, ctx: { params: Promise<Params> }) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    const { code } = await ctx.params;

    if (!code) return success({ name: null, code: null, label: null });

    const data = await withCache(CACHE_KEYS.unitCode(`${code}:${user.id}`), async () => {
      const name = await lookupUnitName(pool, code, user.id);
      return { name, code, label: formatUnit(code, name), known: name !== null };
    });

    return success(data);
  } catch (error) {
    console.error('Error fetching unit name:', error);
    return serverError('Kunde inte hämta enhetsnamn');
  }
}
