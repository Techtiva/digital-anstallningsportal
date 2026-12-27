import type { NextRequest } from 'next/server';
import { getSyncStatus, runLdapSync, SyncBusyError } from '@/lib/directory/sync';
import { requireSystemAdmin } from '@/lib/settings/http';
import { getSettings } from '@/lib/settings/store';

/**
 * GET /api/admin/system/ldap/sync – senaste synkens status
 */
export async function GET(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  return Response.json({ status: await getSyncStatus() });
}

/**
 * POST /api/admin/system/ldap/sync – kör en synk nu med sparade inställningar
 */
export async function POST(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  if ((await getSettings('directory')).lifecycle !== 'ldap') {
    return Response.json(
      { error: 'Spara inställningarna med LDAP som källa först' },
      { status: 409 }
    );
  }
  try {
    console.warn(`LDAP sync started by ${auth.user.email}`);
    return Response.json({ status: await runLdapSync('manual') });
  } catch (error) {
    if (error instanceof SyncBusyError)
      return Response.json({ error: error.message }, { status: 409 });
    throw error;
  }
}
