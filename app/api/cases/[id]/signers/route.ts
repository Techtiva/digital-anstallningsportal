import type { NextRequest } from 'next/server';
import { forbidden, getAuthenticatedUser, unauthorized } from '@/lib/api-auth';
import { signingErrorResponse } from '@/lib/bankid/http';
import {
  canChangeSecondManager,
  isCaseManager,
  listSecondManagerCandidates,
  loadCaseSigners,
  setSecondManager,
} from '@/lib/bankid/signers';
import { userHasAccessToCase } from '@/lib/db-cases';
import { canSignCases, hasFullAccess } from '@/lib/rbac';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/cases/[id]/signers
 * Utsedd chef och andra chef, om den inloggade får signera och om hen får ändra andra chef
 * (då med de användare som kan väljas)
 */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { id: caseId } = await context.params;
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');
    if (!(await userHasAccessToCase(caseId, user.id, hasFullAccess(user.role)))) {
      return forbidden('Du har inte behörighet till detta ärende');
    }

    const signers = await loadCaseSigners(caseId);
    const canChange = canChangeSecondManager(signers, user) && !signers.managerSigned;
    const me = [signers.designated, signers.second].find((s) => s?.id === user.id);
    return Response.json({
      ...signers,
      canSign: canSignCases(user.role) && isCaseManager(signers, user.id),
      // Ny länk till arbetstagaren efter chefens signatur
      canManageLink: canSignCases(user.role) && (hasFullAccess(user.role) || isCaseManager(signers, user.id)),
      // Den inloggade är chef för ärendet men kan inte signera förrän personnumret finns
      missingPersonalNumber: Boolean(me && !me.hasPersonalNumber),
      canChange,
      candidates: canChange ? await listSecondManagerCandidates() : [],
    });
  } catch (error) {
    return signingErrorResponse(error);
  }
}

/**
 * PUT /api/cases/[id]/signers
 * Body: { secondManagerId: string | null }. Lägger till, byter eller tar bort andra chef.
 */
export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    const { id: caseId } = await context.params;
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');

    const body = (await req.json().catch(() => ({}))) as { secondManagerId?: string | null };
    const updated = await setSecondManager(caseId, user, body.secondManagerId ?? null);
    return Response.json({
      ...updated,
      message: updated.second ? `${updated.second.name} kan nu signera ärendet` : 'Andra chefen är borttagen',
    });
  } catch (error) {
    return signingErrorResponse(error);
  }
}
