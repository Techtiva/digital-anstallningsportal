import pool from '@/lib/db';
import { getSettings } from '@/lib/settings/store';
import { groupList, pickRole, type RoleMapping } from './match';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * Rolltilldelning från grupper (LDAP, SCIM eller IdP-anspråk vid inloggning). Varje roll har en
 * lista grupper (namn, DN eller objekt-id); matchar en användare flera roller vinner högst prioritet.
 */

export { groupList, pickRole, type RoleMapping } from './match';

export async function loadRoleMappings(): Promise<RoleMapping[]> {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT id, name, priority, idp_groups FROM roles');
  return rows.map((r) => ({
    id: r.id as number,
    name: r.name as string,
    priority: Number(r.priority) || 0,
    groups: groupList(r.idp_groups as string | null),
  }));
}

/**
 * Rollen för en användare med givna grupper. null betyder "ändra inte": ingen roll har grupper
 * konfigurerade, så gruppstyrning är inte i bruk.
 */
export async function resolveRole(groups: string[]): Promise<RoleMapping | null> {
  const roles = await loadRoleMappings();
  if (!roles.some((r) => r.groups.length > 0)) return null;
  const matched = pickRole(groups, roles);
  if (matched) return matched;
  const { defaultRole } = await getSettings('roles');
  return roles.find((r) => r.name === defaultRole) ?? roles.find((r) => r.name === 'Medarbetare') ?? null;
}
