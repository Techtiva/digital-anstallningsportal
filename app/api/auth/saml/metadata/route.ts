import { getSamlSettings, getSpMetadata } from '@/lib/saml';

export const dynamic = 'force-dynamic';

/**
 * SP-metadata (entityID, ACS-URL, ev. signeringscertifikat) att registrera i IdP:n
 */
export async function GET() {
  if (!(await getSamlSettings()).enabled) {
    return Response.json({ error: 'SAML login is not enabled' }, { status: 404 });
  }

  return new Response(await getSpMetadata(), {
    headers: { 'Content-Type': 'application/samlmetadata+xml; charset=utf-8' },
  });
}
