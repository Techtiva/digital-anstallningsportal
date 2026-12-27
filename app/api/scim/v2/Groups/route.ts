import type { NextRequest } from 'next/server';
import {
  authenticateScim,
  createScimGroup,
  listGroups,
  listResponse,
  paging,
  parseFilter,
  ScimConflictError,
  scimError,
  scimJson,
  toScimGroup,
} from '@/lib/scim/core';

/** GET /api/scim/v2/Groups?filter=displayName eq "..." */
export async function GET(req: NextRequest) {
  const denied = await authenticateScim(req);
  if (denied) return denied;
  const filter = parseFilter(req.nextUrl.searchParams.get('filter'));
  if (filter === 'invalid') return scimError(400, 'Filtret stöds inte', 'invalidFilter');
  const { startIndex, count } = paging(req);
  const { groups, total } = await listGroups(filter, startIndex, count);
  return listResponse(await Promise.all(groups.map(toScimGroup)), total, startIndex);
}

/** POST /api/scim/v2/Groups */
export async function POST(req: NextRequest) {
  const denied = await authenticateScim(req);
  if (denied) return denied;
  try {
    const group = await createScimGroup(await req.json());
    return scimJson(await toScimGroup(group), 201);
  } catch (error) {
    if (error instanceof ScimConflictError) return scimError(409, error.message, 'uniqueness');
    return scimError(400, (error as Error).message, 'invalidValue');
  }
}
