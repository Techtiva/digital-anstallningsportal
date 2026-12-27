import type { NextRequest } from 'next/server';
import {
  authenticateScim,
  listResponse,
  SCHEMA_GROUP,
  SCHEMA_USER,
  scimBase,
} from '@/lib/scim/core';

/** Resurstyperna tjänsten har (RFC 7643 kap. 6) */
export async function GET(req: NextRequest) {
  const denied = await authenticateScim(req);
  if (denied) return denied;
  const type = (id: string, endpoint: string, schema: string) => ({
    schemas: ['urn:ietf:params:scim:schemas:core:2.0:ResourceType'],
    id,
    name: id,
    endpoint,
    schema,
    meta: { resourceType: 'ResourceType', location: `${scimBase()}/ResourceTypes/${id}` },
  });
  return listResponse(
    [type('User', '/Users', SCHEMA_USER), type('Group', '/Groups', SCHEMA_GROUP)],
    2,
    1
  );
}
