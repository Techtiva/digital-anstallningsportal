import type { NextRequest } from 'next/server';
import { NavetError, hamta, testNavetToken } from '@/lib/navet/client';
import { logLookup } from '@/lib/navet/lookup';
import { toLookupResult } from '@/lib/navet/map';
import { parsePersonnummer } from '@/lib/personnummer';
import { requireSystemAdmin } from '@/lib/settings/http';
import { resolveDraft } from '@/lib/settings/store';

/**
 * POST /api/admin/system/navet/test
 * Body: { value, personalNumber? } med formulärets (ev. osparade) inställningar. Hämtar en token och,
 * om ett (test)personnummer anges, slår upp det. Svaret visar bara träff eller inte, inga personuppgifter.
 */
export async function POST(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;

  try {
    const body = (await req.json()) as { value?: unknown; personalNumber?: string };
    const settings = await resolveDraft('navet', body.value);
    await testNavetToken(settings);
    if (!body.personalNumber) {
      return Response.json({ message: 'Anslutningen fungerar: token hämtad från Skatteverket' });
    }

    const personalNumber = parsePersonnummer(body.personalNumber);
    if (!personalNumber) return Response.json({ error: 'Ogiltigt personnummer' }, { status: 400 });
    const { response, correlationId } = await hamta(settings, personalNumber);
    // Samma regel som i anställningsflödet: skyddade, avregistrerade och saknade ger bara "ingen träff"
    const { person, outcome } = toLookupResult(response, personalNumber);
    // Ett testuppslag är också ett uppslag av personuppgifter och loggas som andra
    await logLookup(auth.user.id, personalNumber, outcome, correlationId);
    return Response.json({ message: `Anslutningen fungerar: ${person ? 'personen hittades' : 'ingen träff'}` });
  } catch (error) {
    const message = error instanceof NavetError ? error.message : (error as Error).message;
    console.warn('Navet test failed:', message);
    return Response.json({ error: `Misslyckades: ${message}` }, { status: 502 });
  }
}
