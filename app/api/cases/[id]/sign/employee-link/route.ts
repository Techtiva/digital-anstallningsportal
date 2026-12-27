import type { NextRequest } from 'next/server';
import { canSignCases, forbidden, getAuthenticatedUser, unauthorized } from '@/lib/api-auth';
import { signingErrorResponse } from '@/lib/bankid/http';
import { isCaseManager, loadCaseSigners } from '@/lib/bankid/signers';
import { renewEmployeeLink } from '@/lib/bankid/signing';
import { hasFullAccess } from '@/lib/rbac';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/cases/[id]/sign/employee-link
 * Skapar en ny signeringslänk till arbetstagaren (den gamla slutar gälla)
 */
export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const { id: caseId } = await context.params;

    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!canSignCases(user)) return forbidden('Du har inte behörighet att signera ärenden');
    // HR och SystemAdmin, eller ärendets utsedda/andra chef
    if (!hasFullAccess(user.role) && !isCaseManager(await loadCaseSigners(caseId), user.id)) {
      return forbidden('Du har inte behörighet till detta ärende');
    }

    return Response.json(await renewEmployeeLink(caseId, user.id));
  } catch (error) {
    return signingErrorResponse(error);
  }
}
