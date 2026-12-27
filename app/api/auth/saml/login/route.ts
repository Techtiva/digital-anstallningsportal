import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { getSaml, getSamlSettings, safeCallbackUrl } from '@/lib/saml';

export const dynamic = 'force-dynamic';

/**
 * Startar SAML-inloggning: skickar användaren till IdP:n med en AuthnRequest (HTTP-Redirect binding)
 */
export async function GET(req: NextRequest) {
  if (!(await getSamlSettings()).enabled) {
    return Response.json({ error: 'SAML login is not enabled' }, { status: 404 });
  }

  const callbackUrl = safeCallbackUrl(req.nextUrl.searchParams.get('callbackUrl'));
  const { saml } = await getSaml();
  return NextResponse.redirect(await saml.getAuthorizeUrlAsync(callbackUrl, {}));
}
