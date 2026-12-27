import type { NextRequest } from 'next/server';
import {
  authenticateScim,
  deleteScimGroup,
  getGroupRow,
  patchScimGroup,
  replaceScimGroup,
  scimError,
  scimJson,
  toScimGroup,
} from '@/lib/scim/core';

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function found(req: NextRequest, context: RouteContext) {
  const denied = await authenticateScim(req);
  if (denied) return { response: denied };
  const { id } = await context.params;
  return (await getGroupRow(id)) ? { id } : { response: scimError(404, 'Gruppen finns inte') };
}

export async function GET(req: NextRequest, context: RouteContext) {
  const r = await found(req, context);
  return r.response ?? scimJson(await toScimGroup((await getGroupRow(r.id))!));
}

export async function PUT(req: NextRequest, context: RouteContext) {
  const r = await found(req, context);
  if (r.response) return r.response;
  await replaceScimGroup(r.id, await req.json());
  return scimJson(await toScimGroup((await getGroupRow(r.id))!));
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const r = await found(req, context);
  if (r.response) return r.response;
  const body = (await req.json()) as {
    Operations?: { op: string; path?: string; value?: unknown }[];
  };
  await patchScimGroup(r.id, body.Operations ?? []);
  // Entra förväntar 204 utan innehåll på grupp-PATCH
  return new Response(null, { status: 204 });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const r = await found(req, context);
  if (r.response) return r.response;
  await deleteScimGroup(r.id);
  return new Response(null, { status: 204 });
}
