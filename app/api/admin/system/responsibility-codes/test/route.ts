import type { NextRequest } from 'next/server';
import { previewApiCodes } from '@/lib/responsibility/sync';
import { requireSystemAdmin } from '@/lib/settings/http';
import { resolveDraft } from '@/lib/settings/store';

/**
 * POST /api/admin/system/responsibility-codes/test
 * Body: { value } med formulärets (ev. osparade) inställningar. Hämtar från API:t och visar vad en
 * synk skulle göra, utan att ändra något.
 */
export async function POST(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;

  try {
    const body = (await req.json()) as { value?: unknown };
    const settings = await resolveDraft('responsibilityCodes', body.value);
    if (!settings.api.url) return Response.json({ error: 'Ange API:ts adress' }, { status: 400 });
    const { counts, unmatchedSample } = await previewApiCodes(settings);
    return Response.json({ counts, unmatchedSample });
  } catch (error) {
    const message = (error as Error).message;
    console.warn('Responsibility code API test failed:', message);
    return Response.json({ error: `Misslyckades: ${message}` }, { status: 502 });
  }
}
