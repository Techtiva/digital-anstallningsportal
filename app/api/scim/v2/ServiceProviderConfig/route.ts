import type { NextRequest } from 'next/server';
import { authenticateScim, scimJson } from '@/lib/scim/core';

/** Vad den här SCIM-tjänsten stöder (RFC 7643 kap. 5) */
export async function GET(req: NextRequest) {
  const denied = await authenticateScim(req);
  if (denied) return denied;
  return scimJson({
    schemas: ['urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig'],
    patch: { supported: true },
    bulk: { supported: false, maxOperations: 0, maxPayloadSize: 0 },
    filter: { supported: true, maxResults: 200 },
    changePassword: { supported: false },
    sort: { supported: false },
    etag: { supported: false },
    authenticationSchemes: [
      {
        type: 'oauthbearertoken',
        name: 'Bearer token',
        description: 'Token från Systeminställningar > Användarkatalog',
      },
    ],
  });
}
