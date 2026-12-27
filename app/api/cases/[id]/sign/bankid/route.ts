import type { NextRequest } from 'next/server';
import { canSignCases, forbidden, getAuthenticatedUser, unauthorized } from '@/lib/api-auth';
import { signingErrorResponse } from '@/lib/bankid/http';
import { endUserIp, startManagerSigning } from '@/lib/bankid/signing';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/cases/[id]/sign/bankid
 * Startar chefens BankID-signering av ärendet
 */
export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const { id: caseId } = await context.params;

    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!canSignCases(user)) return forbidden('Du har inte behörighet att signera ärenden');
    // Att användaren är ärendets utsedda eller andra chef kontrolleras i startManagerSigning

    return Response.json(await startManagerSigning(caseId, user.id, endUserIp(req.headers)));
  } catch (error) {
    return signingErrorResponse(error);
  }
}
