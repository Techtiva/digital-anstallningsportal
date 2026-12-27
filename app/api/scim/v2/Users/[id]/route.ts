import type { NextRequest } from 'next/server';
import {
  authenticateScim,
  deprovisionScimUser,
  getUserRow,
  patchScimUser,
  replaceScimUser,
  ScimConflictError,
  scimError,
  scimJson,
  toScimUser,
} from '@/lib/scim/core';

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function found(req: NextRequest, context: RouteContext) {
  const denied = await authenticateScim(req);
  if (denied) return { response: denied };
  const { id } = await context.params;
  const user = await getUserRow(id);
  return user ? { id, user } : { response: scimError(404, 'Användaren finns inte') };
}

export async function GET(req: NextRequest, context: RouteContext) {
  const r = await found(req, context);
  return r.response ?? scimJson(toScimUser(r.user));
}

export async function PUT(req: NextRequest, context: RouteContext) {
  const r = await found(req, context);
  if (r.response) return r.response;
  try {
    await replaceScimUser(r.id, await req.json());
    return scimJson(toScimUser((await getUserRow(r.id))!));
  } catch (error) {
    if (error instanceof ScimConflictError) return scimError(409, error.message, 'uniqueness');
    throw error;
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const r = await found(req, context);
  if (r.response) return r.response;
  try {
    const body = (await req.json()) as {
      Operations?: { op: string; path?: string; value?: unknown }[];
    };
    await patchScimUser(r.id, body.Operations ?? []);
    const user = (await getUserRow(r.id))!;
    if (user.disabled) console.warn(`SCIM: user ${user.email} is inactive`);
    return scimJson(toScimUser(user));
  } catch (error) {
    if (error instanceof ScimConflictError) return scimError(409, error.message, 'uniqueness');
    throw error;
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const r = await found(req, context);
  if (r.response) return r.response;
  await deprovisionScimUser(r.id);
  console.warn(`SCIM: deprovisioned user ${r.user.email}`);
  return new Response(null, { status: 204 });
}
