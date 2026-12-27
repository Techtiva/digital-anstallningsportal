import type { NextRequest } from 'next/server';
import { badRequest, forbidden, tooManyRequests } from '@/lib/api-auth';
import { checkRateLimit } from '@/lib/cache';
import { consumeSetupCode, verifySetupCode } from '@/lib/setup/code';
import { getSetupState, saveSetupState } from '@/lib/setup/state';
import { createLocalUser, LocalUserError } from '@/lib/setup/users';

/**
 * POST /api/setup/admin – skapar den första administratören.
 * Body: { code, email, name, password }. Kräver engångskoden från serverloggen och fungerar bara
 * så länge ingen administratör finns.
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if (!(await checkRateLimit(`setup-admin:${ip}`, 10, 15 * 60_000))) return tooManyRequests();

  const state = await getSetupState();
  if (state.completed || !state.needsAdmin) return forbidden('Det finns redan en administratör');

  const body = (await req.json()) as { code?: string; email?: string; name?: string; password?: string };
  if (!body.code || !(await verifySetupCode(body.code))) {
    console.warn(`Setup: wrong installation code from ${ip}`);
    return badRequest('Fel installationskod. Koden finns i serverloggen (docker compose logs app).');
  }
  try {
    const adminId = await createLocalUser({
      email: body.email ?? '',
      name: body.name ?? '',
      role: 'SystemAdmin',
      password: body.password ?? '',
    });
    // Spara att installationen pågår: annars räknas en databas med admin men utan sparad status
    // som en befintlig, färdig installation och lokal inloggning stängs innan guiden är klar
    await saveSetupState({ completed: false }, adminId);
  } catch (error) {
    if (error instanceof LocalUserError) return badRequest(error.message);
    throw error;
  }
  await consumeSetupCode();
  console.warn(`Setup: first administrator ${body.email} created`);
  return Response.json({ message: 'Administratören är skapad' });
}
