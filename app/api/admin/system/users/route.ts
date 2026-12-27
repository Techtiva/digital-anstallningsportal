import type { NextRequest } from 'next/server';
import { badRequest, serverError } from '@/lib/api-auth';
import pool from '@/lib/db';
import { maskPersonnummer } from '@/lib/personnummer';
import { requireSystemAdmin } from '@/lib/settings/http';
import { getSetupState } from '@/lib/setup/state';
import { createLocalUser, LocalUserError } from '@/lib/setup/users';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * GET /api/admin/system/users
 * Alla konton med roll, källa och status
 */
export async function GET(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  try {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT u.id, u.email, u.name, r.name AS role, u.role_source, u.source, u.password_hash, u.disabled, u.disabled_by_sync,
              u.missing_since, u.created_at, u.personal_number
       FROM users u JOIN roles r ON r.id = u.role_id
       ORDER BY u.disabled, u.name, u.email`
    );
    const state = await getSetupState();
    return Response.json({
      currentUserId: auth.user.id,
      // Testläge: användare kan skapas här och logga in med lösenord
      localAccounts: state.localLogin,
      // Bara i testläge: testlösenord även på konton från LDAP, SCIM och inloggning
      testPasswords: state.mode === 'test',
      users: rows.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        roleSource: u.role_source,
        source: u.source,
        hasPassword: Boolean(u.password_hash),
        disabled: Boolean(u.disabled),
        disabledBySync: Boolean(u.disabled_by_sync),
        missingSince: u.missing_since,
        // Maskerat: hela numret lämnar aldrig servern
        personalNumber: maskPersonnummer(u.personal_number as string | null) || null,
        createdAt: u.created_at,
      })),
    });
  } catch (error) {
    console.error('Error reading users:', error);
    return serverError('Kunde inte läsa användare');
  }
}

/**
 * POST /api/admin/system/users – skapar ett lokalt konto (bara i testläge).
 * Body: { email, name, role, password }
 */
export async function POST(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  if (!(await getSetupState()).localLogin) {
    return badRequest('Användare kan bara skapas manuellt i testläge; i produktion kommer de från inloggning, LDAP eller SCIM');
  }
  try {
    const body = (await req.json()) as { email?: string; name?: string; role?: string; password?: string };
    await createLocalUser({ email: body.email ?? '', name: body.name ?? '', role: body.role ?? '', password: body.password ?? '' });
    console.warn(`Local user ${body.email} (${body.role}) created by ${auth.user.email}`);
    return Response.json({ message: 'Användaren är skapad' }, { status: 201 });
  } catch (error) {
    if (error instanceof LocalUserError) return badRequest(error.message);
    console.error('Error creating user:', error);
    return serverError('Kunde inte skapa användaren');
  }
}
