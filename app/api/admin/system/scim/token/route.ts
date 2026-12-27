import type { NextRequest } from 'next/server';
import { createScimToken, getScimTokenInfo, revokeScimToken, scimBase } from '@/lib/scim/core';
import { requireSystemAdmin } from '@/lib/settings/http';

/** GET: bas-URL och info om nuvarande token (aldrig själva token) */
export async function GET(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  return Response.json({ baseUrl: scimBase(), token: await getScimTokenInfo() });
}

/** POST: skapar en ny token (den gamla slutar gälla). Token visas bara i detta svar. */
export async function POST(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  const secret = await createScimToken(auth.user.email);
  console.warn(`SCIM token created by ${auth.user.email}`);
  return Response.json({ baseUrl: scimBase(), secret, token: await getScimTokenInfo() });
}

/** DELETE: återkallar token; SCIM-anrop nekas tills en ny skapas */
export async function DELETE(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  await revokeScimToken();
  console.warn(`SCIM token revoked by ${auth.user.email}`);
  return new Response(null, { status: 204 });
}
