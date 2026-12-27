import type { NextRequest } from 'next/server';
import { ldapErrorMessage } from '@/lib/directory/http';
import { testConnection } from '@/lib/directory/ldap';
import { requireSystemAdmin } from '@/lib/settings/http';
import { resolveDraft } from '@/lib/settings/store';

/**
 * POST /api/admin/system/ldap/test
 * Body: { value } med formulärets (ev. osparade) katalog-inställningar. Ansluter, binder och räknar.
 */
export async function POST(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  try {
    const { value } = (await req.json()) as { value?: unknown };
    const { ldap } = await resolveDraft('directory', value);
    const result = await testConnection(ldap);
    return Response.json({
      message: `Anslutningen fungerar: ${result.withEmail} användare med e-post (av ${result.users}), ${result.groups} grupper`,
      ...result,
    });
  } catch (error) {
    return Response.json({ error: ldapErrorMessage(error) }, { status: 502 });
  }
}
