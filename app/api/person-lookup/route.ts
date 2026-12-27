import type { NextRequest } from 'next/server';
import {
  applyRateLimit,
  badRequest,
  forbidden,
  getAuthenticatedUser,
  serverError,
  success,
  unauthorized,
} from '@/lib/api-auth';
import { NavetError } from '@/lib/navet/client';
import { isLookupEnabled, lookupPerson } from '@/lib/navet/lookup';
import { NO_HIT_MESSAGE } from '@/lib/navet/map';
import { personnummerError, parsePersonnummer } from '@/lib/personnummer';
import { canCreateCasesRole } from '@/lib/rbac';

/**
 * GET /api/person-lookup
 * Om uppslag i folkbokföringen är på; annars fylls personuppgifterna i för hand
 */
export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return unauthorized('Du måste vara inloggad');
  try {
    return success({ enabled: await isLookupEnabled() });
  } catch (error) {
    console.error('Error reading lookup settings:', error);
    return success({ enabled: false });
  }
}

/**
 * POST /api/person-lookup
 * Body: { personalNumber }. Hämtar namn och adress från folkbokföringen (Skatteverket/Navet).
 */
export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return unauthorized('Du måste vara inloggad');
  if (!canCreateCasesRole(user.role)) return forbidden('Du har inte behörighet att hämta personuppgifter');

  const rateLimitResponse = await applyRateLimit(`lookup:${user.id}`, 30, 60_000);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const body = (await req.json().catch(() => ({}))) as { personalNumber?: string };
    const personalNumber = parsePersonnummer(body.personalNumber);
    if (!personalNumber) return badRequest(personnummerError(body.personalNumber) ?? 'Ogiltigt personnummer');

    // Utfallet (skyddad, avregistrerad, saknas) skickas aldrig till klienten, bara träff eller inte
    const { person } = await lookupPerson(user.id, personalNumber);
    return success(person ? { personalNumber, found: true, person } : { personalNumber, found: false, message: NO_HIT_MESSAGE });
  } catch (error) {
    if (error instanceof NavetError) {
      return Response.json({ error: error.message }, { status: error.status === 409 ? 409 : 502 });
    }
    console.error('Error in person lookup:', error);
    return serverError('Ett fel uppstod vid uppslag i folkbokföringen');
  }
}
