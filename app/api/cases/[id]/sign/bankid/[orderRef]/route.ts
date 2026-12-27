import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized } from '@/lib/api-auth';
import { signingErrorResponse } from '@/lib/bankid/http';
import { cancelOrder, pollManagerSigning } from '@/lib/bankid/signing';

interface RouteContext {
  params: Promise<{ id: string; orderRef: string }>;
}

/**
 * GET /api/cases/[id]/sign/bankid/[orderRef]
 * Status för chefens pågående signering; pollas varje sekund (ny QR-kod varje gång)
 */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { id: caseId, orderRef } = await context.params;
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');

    // Ordern är knuten till användare och ärende; en annan användare får 404
    return Response.json(await pollManagerSigning(caseId, user.id, orderRef), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    return signingErrorResponse(error);
  }
}

/**
 * DELETE /api/cases/[id]/sign/bankid/[orderRef]
 * Avbryter signeringen
 */
export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const { id: caseId, orderRef } = await context.params;
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');

    await cancelOrder(orderRef, { kind: 'manager', caseId, ownerId: user.id });
    return new Response(null, { status: 204 });
  } catch (error) {
    return signingErrorResponse(error);
  }
}
