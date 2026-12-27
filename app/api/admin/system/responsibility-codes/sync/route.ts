import type { NextRequest } from 'next/server';
import { badRequest } from '@/lib/api-auth';
import { runLdapSync, SyncBusyError } from '@/lib/directory/sync';
import { EntraSyncBusyError, runEntraSync } from '@/lib/entra/sync';
import { CodeSyncBusyError, getCodeSyncStatus, runApiCodeSync } from '@/lib/responsibility/sync';
import { requireSystemAdmin } from '@/lib/settings/http';
import { getSettings } from '@/lib/settings/store';

/** GET /api/admin/system/responsibility-codes/sync – senaste synkens status */
export async function GET(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  return Response.json({ status: await getCodeSyncStatus() });
}

/**
 * POST /api/admin/system/responsibility-codes/sync – synkar nu med sparade inställningar.
 * Från LDAP körs hela användarsynken (koderna läses i samma sökning).
 */
export async function POST(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;

  const settings = await getSettings('responsibilityCodes');
  try {
    if (settings.source === 'api') {
      const status = await runApiCodeSync('manual');
      return Response.json({ status }, { status: status.ok ? 200 : 502 });
    }
    if (settings.source === 'entra') {
      // Hela Entra-synken (även telefonnummer om de också hämtas från Entra)
      const entra = await runEntraSync('manual');
      const status = await getCodeSyncStatus();
      return Response.json({ status, ...(!entra.ok && { error: entra.error }) }, { status: entra.ok ? 200 : 502 });
    }
    if (settings.source === 'ldap') {
      if ((await getSettings('directory')).lifecycle !== 'ldap') {
        return badRequest('Ansvarskoder från LDAP kräver att Användarkatalog synkar från LDAP');
      }
      const ldap = await runLdapSync('manual');
      const status = await getCodeSyncStatus();
      if (!ldap.ok) return Response.json({ status, error: `LDAP-synken misslyckades: ${ldap.error}` }, { status: 502 });
      return Response.json({ status });
    }
    return badRequest('Ingen synk är vald; ansvarskoderna läggs in för hand');
  } catch (error) {
    if (error instanceof CodeSyncBusyError || error instanceof SyncBusyError || error instanceof EntraSyncBusyError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    console.error('Responsibility code sync failed:', error);
    return Response.json({ error: 'Synken misslyckades' }, { status: 500 });
  }
}
