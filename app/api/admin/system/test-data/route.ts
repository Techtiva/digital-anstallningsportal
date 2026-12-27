import type { NextRequest } from 'next/server';
import { badRequest } from '@/lib/api-auth';
import { invalidateCachePattern } from '@/lib/cache';
import { requireSystemAdmin } from '@/lib/settings/http';
import { getSetupState } from '@/lib/setup/state';
import { seedTestData } from '@/lib/setup/test-data';

/**
 * POST /api/admin/system/test-data – lägger in minimal testdata (bara i testläge).
 * Kan köras flera gånger; bara det som saknas läggs in.
 */
export async function POST(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  if ((await getSetupState()).mode !== 'test') return badRequest('Testdata kan bara läggas in i testläge');

  const added = await seedTestData();
  // Referensdata cachas per lista; töm så att formulären visar det nya direkt
  await invalidateCachePattern('ref:*');
  console.warn(`Test data seeded by ${auth.user.email}: ${JSON.stringify(added)}`);
  return Response.json({ added });
}
