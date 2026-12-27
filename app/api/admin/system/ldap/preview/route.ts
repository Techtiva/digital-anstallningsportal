import type { NextRequest } from 'next/server';
import { ldapErrorMessage } from '@/lib/directory/http';
import { previewLdapSync } from '@/lib/directory/sync';
import { requireSystemAdmin } from '@/lib/settings/http';
import { resolveDraft } from '@/lib/settings/store';

const SAMPLE = 10;

/**
 * POST /api/admin/system/ldap/preview
 * Body: { value }. Vad en synk skulle göra, utan att ändra något.
 */
export async function POST(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  try {
    const { value } = (await req.json()) as { value?: unknown };
    const { plan, found, skipped, roles } = await previewLdapSync(
      await resolveDraft('directory', value)
    );
    const roleName = (id?: number) => roles.find((r) => r.id === id)?.name;
    return Response.json({
      found,
      skipped,
      counts: {
        create: plan.create.length,
        update: plan.update.length,
        returned: plan.returned.length,
        markMissing: plan.markMissing.length,
        disable: plan.disable.length,
        remove: plan.remove.length,
      },
      samples: {
        create: plan.create
          .slice(0, SAMPLE)
          .map((c) => ({ email: c.user.email, name: c.user.name, role: roleName(c.roleId) })),
        update: plan.update.slice(0, SAMPLE).map((u) => ({
          email: u.email,
          changes: Object.keys(u.changes),
          ...(u.changes.roleId && { role: roleName(u.changes.roleId) }),
        })),
        disable: plan.disable.slice(0, SAMPLE).map((d) => d.email),
        remove: plan.remove.slice(0, SAMPLE).map((d) => d.email),
      },
    });
  } catch (error) {
    return Response.json({ error: ldapErrorMessage(error) }, { status: 502 });
  }
}
