import type { NextRequest } from 'next/server';
import {
  authenticateScim,
  createScimUser,
  listResponse,
  listUsers,
  paging,
  parseFilter,
  ScimConflictError,
  scimError,
  scimJson,
  toScimUser,
} from '@/lib/scim/core';

/** GET /api/scim/v2/Users?filter=userName eq "..." */
export async function GET(req: NextRequest) {
  const denied = await authenticateScim(req);
  if (denied) return denied;
  const filter = parseFilter(req.nextUrl.searchParams.get('filter'));
  if (filter === 'invalid') return scimError(400, 'Filtret stöds inte', 'invalidFilter');
  const { startIndex, count } = paging(req);
  const { users, total } = await listUsers(filter, startIndex, count);
  return listResponse(users.map(toScimUser), total, startIndex);
}

/** POST /api/scim/v2/Users */
export async function POST(req: NextRequest) {
  const denied = await authenticateScim(req);
  if (denied) return denied;
  try {
    const user = await createScimUser(await req.json());
    console.warn(`SCIM: created user ${user.email}`);
    return scimJson(toScimUser(user), 201);
  } catch (error) {
    if (error instanceof ScimConflictError) return scimError(409, error.message, 'uniqueness');
    return scimError(400, (error as Error).message, 'invalidValue');
  }
}
