import type { NextRequest } from 'next/server';
import { getAuthenticatedUser } from '@/lib/api-auth';
import { isSystemAdminRole } from '@/lib/rbac';
import { ssoConfigured } from '@/lib/setup/http';
import { getSetupState } from '@/lib/setup/state';
import { hasTestData } from '@/lib/setup/test-data';

export const dynamic = 'force-dynamic';

/**
 * GET /api/setup/status – var installationen står (publik, avslöjar inga uppgifter)
 */
export async function GET(req: NextRequest) {
  const state = await getSetupState();
  const user = await getAuthenticatedUser(req);
  const isAdmin = Boolean(user && isSystemAdminRole(user.role));
  return Response.json({
    completed: state.completed,
    needsAdmin: state.needsAdmin,
    mode: state.mode,
    signedInAsAdmin: isAdmin,
    ...(isAdmin && { ssoConfigured: await ssoConfigured(), hasTestData: await hasTestData(), adminEmail: user!.email }),
  });
}
