import type { NextRequest } from 'next/server';
import { badRequest, notFound, serverError, success } from '@/lib/api-auth';
import pool, { getRoleIdByName, setUserRole } from '@/lib/db';
import { parsePersonnummer } from '@/lib/personnummer';
import { requireSystemAdmin } from '@/lib/settings/http';
import { getSetupState } from '@/lib/setup/state';
import { LocalUserError, setLocalPassword } from '@/lib/setup/users';
import type { RowDataPacket } from 'mysql2/promise';

/** Synkade konton får personnumret från katalogen; övriga (lokala, inloggning) sätts här. Returnerar ett fel. */
async function setPersonalNumber(id: string, source: string, value: string | null): Promise<string | null> {
  if (source === 'ldap' || source === 'scim') return 'Personnumret synkas från användarkatalogen för det här kontot';
  const pnr = value ? parsePersonnummer(value) : null;
  if (value && !pnr) return 'Ogiltigt personnummer';
  await pool.execute('UPDATE users SET personal_number = ? WHERE id = ?', [pnr, id]);
  return null;
}

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * PATCH /api/admin/system/users/[id]
 * Body: { role?, roleSource?: 'groups' | 'manual', disabled?, password? (testläge; katalogkonton bara där),
 *         personalNumber? (konton som inte synkas från LDAP/SCIM; null tömmer) }
 * En roll satt här blir manuell (grupper skriver inte över den) om inte roleSource anges.
 */
export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  const { id } = await context.params;

  try {
    const body = (await req.json()) as {
      role?: string;
      roleSource?: 'groups' | 'manual';
      disabled?: boolean;
      password?: string;
      personalNumber?: string | null;
    };
    // Skydd mot att låsa ut sig själv
    if (
      id === auth.user.id &&
      (body.role !== undefined || body.disabled !== undefined || body.roleSource !== undefined)
    ) {
      return badRequest('Du kan inte ändra din egen roll eller inaktivera dig själv');
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT id, email, source FROM users WHERE id = ?',
      [id]
    );
    if (!rows[0]) return notFound('Användaren finns inte');

    // Lösenord: lokala konton under installationen och i testläge. Konton från LDAP, SCIM och
    // inloggning får ett testlösenord bara i testläge, för att kunna logga in utan SSO.
    if (body.password !== undefined) {
      const state = await getSetupState();
      const allowed = rows[0].source === 'local' ? state.localLogin : state.mode === 'test';
      if (!allowed) return badRequest('Lösenord kan bara sättas i testläge');
      await setLocalPassword(id, body.password);
    }

    if (body.personalNumber !== undefined) {
      const error = await setPersonalNumber(id, rows[0].source as string, body.personalNumber);
      if (error) return badRequest(error);
    }

    if (body.role !== undefined) {
      const roleId = await getRoleIdByName(body.role);
      if (!roleId) return badRequest('Okänd roll');
      await setUserRole(id, roleId, body.roleSource ?? 'manual');
    } else if (body.roleSource !== undefined) {
      if (!['groups', 'manual'].includes(body.roleSource)) return badRequest('Ogiltig rollkälla');
      await pool.execute('UPDATE users SET role_source = ? WHERE id = ?', [body.roleSource, id]);
    }
    if (body.disabled !== undefined) {
      await pool.execute('UPDATE users SET disabled = ?, disabled_by_sync = 0 WHERE id = ?', [
        body.disabled ? 1 : 0,
        id,
      ]);
    }

    // Lösenordet loggas aldrig
    const logged = {
      ...body,
      ...(body.password !== undefined && { password: '(ändrat)' }),
      ...(body.personalNumber !== undefined && { personalNumber: body.personalNumber ? '(ändrat)' : '(borttaget)' }),
    };
    console.warn(
      `User ${rows[0].email as string} changed by ${auth.user.email}: ${JSON.stringify(logged)}`
    );
    return success({ message: 'Användaren är uppdaterad' });
  } catch (error) {
    if (error instanceof LocalUserError) return badRequest(error.message);
    console.error('Error updating user:', error);
    return serverError('Kunde inte uppdatera användaren');
  }
}
