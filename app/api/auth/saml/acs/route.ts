import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { env } from '@/lib/env';
import { SAML_HANDOFF_COOKIE, createHandoff, getSaml, getSamlSettings, safeCallbackUrl, samlIdentity } from '@/lib/saml';

export const dynamic = 'force-dynamic';

/**
 * Assertion Consumer Service: tar emot och validerar SAMLResponse från IdP:n (HTTP-POST binding).
 * Själva sessionen skapas av next-auth via credentials-providern "saml" på /auth/saml.
 */
export async function POST(req: NextRequest) {
  if (!(await getSamlSettings()).enabled) {
    return Response.json({ error: 'SAML login is not enabled' }, { status: 404 });
  }

  const form = await req.formData();
  const samlResponse = form.get('SAMLResponse');
  const relayState = form.get('RelayState');
  const failUrl = new URL('/auth/signin?error=SAML', env.NEXTAUTH_URL);

  if (typeof samlResponse !== 'string') {
    return NextResponse.redirect(failUrl, 303);
  }

  try {
    const { saml, settings } = await getSaml();
    const { profile } = await saml.validatePostResponseAsync({ SAMLResponse: samlResponse });
    const identity = profile?.nameID ? samlIdentity(profile, settings) : null;

    if (!identity) {
      console.error('SAML response is missing NameID or email');
      return NextResponse.redirect(failUrl, 303);
    }

    const handoffId = await createHandoff(identity);
    const completeUrl = new URL('/auth/saml', env.NEXTAUTH_URL);
    completeUrl.searchParams.set('callbackUrl', safeCallbackUrl(typeof relayState === 'string' ? relayState : null));

    const res = NextResponse.redirect(completeUrl, 303);
    res.cookies.set(SAML_HANDOFF_COOKIE, handoffId, {
      httpOnly: true,
      secure: env.NEXTAUTH_URL.startsWith('https://'),
      sameSite: 'lax',
      path: '/',
      maxAge: 120,
    });
    return res;
  } catch (error) {
    console.error('SAML response validation failed:', error);
    return NextResponse.redirect(failUrl, 303);
  }
}
