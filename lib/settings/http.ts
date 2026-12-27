import type { NextRequest } from 'next/server';
import { forbidden, getAuthenticatedUser, unauthorized, type AuthenticatedUser } from '@/lib/api-auth';
import { isSystemAdminRole } from '@/lib/rbac';

/** Systeminställningar får bara läsas och ändras av SystemAdmin (inte HR). */
export async function requireSystemAdmin(
  req: NextRequest
): Promise<{ user: AuthenticatedUser; response?: never } | { user?: never; response: Response }> {
  const user = await getAuthenticatedUser(req);
  if (!user) return { response: unauthorized('Du måste vara inloggad') };
  if (!isSystemAdminRole(user.role)) return { response: forbidden('Endast SystemAdmin har åtkomst till systeminställningar') };
  return { user };
}
