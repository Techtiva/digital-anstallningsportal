import type { NextRequest } from 'next/server';
import { EntraSyncBusyError, entraSyncScope, getEntraSyncStatus, previewEntraSync, runEntraSync } from '@/lib/entra/sync';
import { requireSystemAdmin } from '@/lib/settings/http';

/** GET /api/admin/system/entra-sync – senaste Entra-synkens status och vad som hämtas */
export async function GET(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  const scope = await entraSyncScope();
  return Response.json({
    status: await getEntraSyncStatus(),
    scope: scope && { phone: Boolean(scope.phone), codes: Boolean(scope.codeAttr) },
  });
}

/**
 * POST /api/admin/system/entra-sync – synkar nu med sparade inställningar.
 * Body: { preview: true } visar vad en synk skulle göra utan att ändra något.
 */
export async function POST(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;

  const body = (await req.json().catch(() => ({}))) as { preview?: boolean };
  try {
    if (body.preview) return Response.json({ counts: (await previewEntraSync()).counts });
    const status = await runEntraSync('manual');
    return Response.json({ status }, { status: status.ok ? 200 : 502 });
  } catch (error) {
    if (error instanceof EntraSyncBusyError) return Response.json({ error: error.message }, { status: 409 });
    const message = (error as Error).message;
    console.warn('Entra sync request failed:', message);
    return Response.json({ error: `Misslyckades: ${message}` }, { status: 502 });
  }
}
