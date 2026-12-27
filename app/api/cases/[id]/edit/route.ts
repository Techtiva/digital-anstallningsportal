import type { NextRequest } from 'next/server';
import {
  getAuthenticatedUser,
  unauthorized,
  forbidden,
  notFound,
  serverError,
  success,
} from '@/lib/api-auth';
import { loadCaseFormData } from '@/lib/case-form-data';
import { userHasAccessToCase } from '@/lib/db-cases';
import { hasFullAccess } from '@/lib/rbac';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/cases/[id]/edit
 * Hämtar ett ärende och konverterar det till formulärformat för redigering
 */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { id: caseId } = await context.params;

    // Autentisering
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad');
    }

    // Kontrollera åtkomst (RBAC)
    const seesAllCases = hasFullAccess(user.role);
    const hasAccess = await userHasAccessToCase(caseId, user.id, seesAllCases);

    if (!hasAccess) {
      return forbidden('Du har inte behörighet att se detta ärende');
    }

    const result = await loadCaseFormData(caseId);
    if (!result) {
      return notFound('Ärendet kunde inte hittas');
    }

    return success(result);
  } catch (error) {
    console.error('Error loading case for edit:', error);
    return serverError('Ett fel uppstod vid hämtning av ärende');
  }
}
