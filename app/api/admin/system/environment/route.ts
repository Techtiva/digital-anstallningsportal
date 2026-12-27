import type { NextRequest } from 'next/server';
import { badRequest } from '@/lib/api-auth';
import pool from '@/lib/db';
import { requireSystemAdmin } from '@/lib/settings/http';
import { ssoConfigured, SSO_REQUIRED_MESSAGE } from '@/lib/setup/http';
import { getSetupState, saveSetupState } from '@/lib/setup/state';
import { hasTestData } from '@/lib/setup/test-data';
import type { ResultSetHeader } from 'mysql2/promise';

/** GET /api/admin/system/environment – test- eller produktionsläge */
export async function GET(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  const state = await getSetupState();
  return Response.json({ ...state, ssoConfigured: await ssoConfigured(), hasTestData: await hasTestData() });
}

/**
 * PUT /api/admin/system/environment – byter läge. Body: { mode: 'test' | 'production' }.
 * Till produktion (efter installationen) krävs SSO, eftersom lokala konton då stängs av.
 */
export async function PUT(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  const { mode } = (await req.json()) as { mode?: string };
  if (mode !== 'test' && mode !== 'production') return badRequest('Ogiltigt läge');

  const state = await getSetupState();
  if (mode === 'production' && state.completed && !(await ssoConfigured())) return badRequest(SSO_REQUIRED_MESSAGE);

  await saveSetupState({ mode }, auth.user.id);
  // Testlösenord på konton från katalog eller inloggning gäller bara i testläge; i produktion loggar de in med SSO
  if (mode === 'production') {
    const [result] = await pool.execute<ResultSetHeader>(
      "UPDATE users SET password_hash = NULL WHERE source <> 'local' AND password_hash IS NOT NULL"
    );
    if (result.affectedRows > 0) console.warn(`Removed test passwords from ${result.affectedRows} directory accounts`);
  }
  console.warn(`Environment set to ${mode} by ${auth.user.email}`);
  return Response.json({ ...(await getSetupState()), ssoConfigured: await ssoConfigured(), hasTestData: await hasTestData() });
}
