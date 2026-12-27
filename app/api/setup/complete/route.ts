import type { NextRequest } from 'next/server';
import { badRequest } from '@/lib/api-auth';
import { requireSystemAdmin } from '@/lib/settings/http';
import { ssoConfigured, SSO_REQUIRED_MESSAGE } from '@/lib/setup/http';
import { getSetupState, saveSetupState } from '@/lib/setup/state';

/**
 * POST /api/setup/complete – avslutar installationsguiden.
 * I produktion krävs en aktiv SSO-metod, eftersom lokal inloggning då stängs av.
 */
export async function POST(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;

  const state = await getSetupState();
  if (state.completed) return Response.json({ message: 'Installationen är redan klar' });
  if (state.mode === 'production' && !(await ssoConfigured())) return badRequest(SSO_REQUIRED_MESSAGE);

  await saveSetupState({ completed: true, completedAt: new Date().toISOString() }, auth.user.id);
  console.warn(`Setup completed by ${auth.user.email} (${state.mode})`);
  return Response.json({ message: 'Installationen är klar', mode: state.mode });
}
