import { randomUUID } from 'crypto';
import { hashPassword, passwordProblem } from '@/lib/auth/password';
import pool, { getRoleIdByName } from '@/lib/db';
import { giveTestResponsibilityCodes, hasTestData } from './test-data';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * Lokala konton (e-post + lösenord): installationsguidens första admin och, i testläge,
 * användare som skapas under Administration > Användare.
 */

export class LocalUserError extends Error {}

export async function createLocalUser(input: {
  email: string;
  name: string;
  role: string;
  password: string;
}): Promise<string> {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new LocalUserError('Ange en giltig e-postadress');
  if (!input.name.trim()) throw new LocalUserError('Ange ett namn');
  const weak = passwordProblem(input.password);
  if (weak) throw new LocalUserError(weak);
  const roleId = await getRoleIdByName(input.role);
  if (!roleId) throw new LocalUserError('Okänd roll');

  const [existing] = await pool.execute<RowDataPacket[]>('SELECT id FROM users WHERE email = ?', [email]);
  if (existing.length > 0) throw new LocalUserError('Det finns redan en användare med den e-postadressen');

  const id = randomUUID();
  await pool.execute(
    `INSERT INTO users (id, email, name, azure_id, role_id, source, role_source, password_hash)
     VALUES (?, ?, ?, NULL, ?, 'local', 'manual', ?)`,
    [id, email, input.name.trim(), roleId, await hashPassword(input.password)]
  );
  // I testläge med testdata: ge användaren testets ansvarskoder så att den kan skapa ärenden direkt
  if (await hasTestData()) await giveTestResponsibilityCodes(id);
  return id;
}

export async function setLocalPassword(userId: string, password: string): Promise<void> {
  const weak = passwordProblem(password);
  if (weak) throw new LocalUserError(weak);
  await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(password), userId]);
}
