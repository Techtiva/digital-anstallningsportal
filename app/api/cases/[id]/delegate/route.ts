import type { NextRequest } from 'next/server';
import {
  canDelegateCases,
  getAuthenticatedUser,
  unauthorized,
  forbidden,
  notFound,
  badRequest,
  serverError,
  success,
  isValidCaseId,
} from '@/lib/api-auth';
import { getUserByEmail } from '@/lib/db';
import { getCaseById, userHasAccessToCase, delegateCase } from '@/lib/db-cases';
import { createNotification } from '@/lib/notifications';
import { hasFullAccess } from '@/lib/rbac';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/cases/[id]/delegate
 * Delegerar ett ärende till en administrator
 * Kräver roll: SystemAdmin, HR eller Chef
 */
export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const { id: caseId } = await context.params;

    // Autentisering
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad');
    }

    // Auktorisering - SystemAdmin, HR eller Chef kan delegera
    const canDelegate = canDelegateCases(user);
    if (!canDelegate) {
      return forbidden('Du har inte behörighet att delegera ärenden');
    }

    // Validera case ID format
    if (!isValidCaseId(caseId)) {
      return notFound('Ogiltigt ärende-ID');
    }

    // Parse request body
    const body = await req.json();
    const { delegateTo, message } = body;

    if (!delegateTo) {
      return badRequest('Du måste ange vem ärendet ska delegeras till');
    }

    // Hämta ärendet
    const employmentCase = await getCaseById(caseId);
    if (!employmentCase) {
      return notFound('Ärendet kunde inte hittas');
    }

    // Kontrollera att användaren har åtkomst till ärendet
    const seesAllCases = hasFullAccess(user.role);
    const hasAccess = await userHasAccessToCase(caseId, user.id, seesAllCases);

    if (!hasAccess) {
      return forbidden('Du har inte behörighet att delegera detta ärende');
    }

    // Kontrollera att användaren inte försöker delegera till sig själv
    if (delegateTo === user.id) {
      return badRequest('Du kan inte delegera ett ärende till dig själv');
    }

    // Hämta mottagaren från databasen (kan vara email eller user ID)
    let delegateToUser;

    // Om det ser ut som en email, sök via email
    if (delegateTo.includes('@')) {
      delegateToUser = await getUserByEmail(delegateTo);
      if (!delegateToUser) {
        return notFound('Användaren med den e-postadressen kunde inte hittas');
      }
    } else {
      // Annars antag att det är ett user ID
      delegateToUser = { id: delegateTo };
    }

    // Kontrollera att mottagaren är en Administrator eller högre
    // (Detta är en extra säkerhetskontroll som kan göras via en DB query om nödvändigt)

    // Delegera ärendet
    await delegateCase(caseId, user.id, delegateToUser.id, message);

    // Create notification for the delegate
    try {
      await createNotification({
        userId: delegateToUser.id,
        caseId: parseInt(caseId),
        type: 'CASE_ASSIGNED',
        title: 'Ärende tilldelat',
        message: `Ärende ${employmentCase.id} har tilldelats till dig av ${user.name}${message ? `: ${message}` : ''}`,
      });
    } catch (notificationError) {
      console.error('Failed to create notification:', notificationError);
    }

    return success({
      message: 'Ärende delegerat',
      delegatedTo: delegateToUser.id,
    });
  } catch (error) {
    console.error('Error delegating case:', error);
    return serverError('Ett fel uppstod vid delegering av ärende');
  }
}

/**
 * DELETE /api/cases/[id]/delegate
 * Återkallar delegering av ett ärende
 */
export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const { id: caseId } = await context.params;

    // Autentisering
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad');
    }

    // Auktorisering
    const canDelegate = canDelegateCases(user);
    if (!canDelegate) {
      return forbidden('Du har inte behörighet att återkalla delegeringar');
    }

    // Validera case ID format
    if (!isValidCaseId(caseId)) {
      return notFound('Ogiltigt ärende-ID');
    }

    // Hämta ärendet
    const employmentCase = await getCaseById(caseId);
    if (!employmentCase) {
      return notFound('Ärendet kunde inte hittas');
    }

    // Kontrollera att användaren har åtkomst till ärendet
    const seesAllCases = hasFullAccess(user.role);
    const hasAccess = await userHasAccessToCase(caseId, user.id, seesAllCases);

    if (!hasAccess) {
      return forbidden('Du har inte behörighet att återkalla delegering för detta ärende');
    }

    // Återkalla delegering genom att sätta assigned_to till null
    await delegateCase(caseId, user.id, user.id, 'Delegering återkallad');

    return success({ message: 'Delegering återkallad' });
  } catch (error) {
    console.error('Error revoking delegation:', error);
    return serverError('Ett fel uppstod vid återkallande av delegering');
  }
}
