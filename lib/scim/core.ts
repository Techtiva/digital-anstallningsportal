/* eslint-disable @typescript-eslint/naming-convention -- SCIM-protokollets fältnamn (Resources, Content-Type) och databasens kolumnnamn */
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'crypto';
import type { NextRequest } from 'next/server';
import { checkRateLimit } from '@/lib/cache';
import pool from '@/lib/db';
import { loadRoleMappings, pickRole } from '@/lib/directory/roles';
import { env } from '@/lib/env';
import { parsePersonnummer } from '@/lib/personnummer';
import { getSettings } from '@/lib/settings/store';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * SCIM 2.0 (RFC 7643/7644) för livscykelhantering från en identitetsleverantör, t.ex. Entra ID:s
 * provisionering. Kräver att Användarkatalog har SCIM som källa och en bearer-token därifrån.
 */

export const SCHEMA_USER = 'urn:ietf:params:scim:schemas:core:2.0:User';
export const SCHEMA_GROUP = 'urn:ietf:params:scim:schemas:core:2.0:Group';
const SCHEMA_LIST = 'urn:ietf:params:scim:api:messages:2.0:ListResponse';
const SCHEMA_ERROR = 'urn:ietf:params:scim:api:messages:2.0:Error';
export const SCHEMA_PATCH = 'urn:ietf:params:scim:api:messages:2.0:PatchOp';

export const scimBase = () => `${env.NEXTAUTH_URL}/api/scim/v2`;

export function scimJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/scim+json' },
  });
}

export function scimError(status: number, detail: string, scimType?: string): Response {
  return scimJson(
    { schemas: [SCHEMA_ERROR], status: String(status), detail, ...(scimType && { scimType }) },
    status
  );
}

export function listResponse(resources: unknown[], total: number, startIndex: number): Response {
  return scimJson({
    schemas: [SCHEMA_LIST],
    totalResults: total,
    startIndex,
    itemsPerPage: resources.length,
    Resources: resources,
  });
}

// ---------- Token ----------

const TOKEN_ROW = 'scim_token';
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

export interface ScimTokenInfo {
  hint: string;
  createdAt: string;
  createdBy: string;
}

async function readTokenRow(): Promise<(ScimTokenInfo & { hash: string }) | null> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT value FROM system_settings WHERE name = ?',
    [TOKEN_ROW]
  );
  return rows[0] ? (JSON.parse(rows[0].value as string) as ScimTokenInfo & { hash: string }) : null;
}

export async function getScimTokenInfo(): Promise<ScimTokenInfo | null> {
  const row = await readTokenRow();
  return row && { hint: row.hint, createdAt: row.createdAt, createdBy: row.createdBy };
}

/** Skapar en ny token (ersätter den gamla). Själva token visas en gång; bara hashen sparas. */
export async function createScimToken(createdBy: string): Promise<string> {
  const token = `scim_${randomBytes(32).toString('base64url')}`;
  const row = {
    hash: sha256(token),
    hint: `…${token.slice(-4)}`,
    createdAt: new Date().toISOString(),
    createdBy,
  };
  await pool.execute(
    `INSERT INTO system_settings (name, value, updated_by) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE value = VALUES(value), updated_by = VALUES(updated_by)`,
    [TOKEN_ROW, JSON.stringify(row), createdBy]
  );
  return token;
}

export async function revokeScimToken(): Promise<void> {
  await pool.execute('DELETE FROM system_settings WHERE name = ?', [TOKEN_ROW]);
}

/** null om anropet får fortsätta, annars SCIM-felsvaret */
export async function authenticateScim(req: NextRequest): Promise<Response | null> {
  const header = req.headers.get('authorization') ?? '';
  const token = /^Bearer\s+(.+)$/i.exec(header)?.[1]?.trim();
  const row = await readTokenRow();
  const given = Buffer.from(sha256(token ?? ''), 'hex');
  if (!token || !row || !timingSafeEqual(given, Buffer.from(row.hash, 'hex'))) {
    return scimError(401, 'Ogiltig eller saknad bearer-token');
  }
  if ((await getSettings('directory')).lifecycle !== 'scim') {
    return scimError(403, 'SCIM är inte aktiverat (Systeminställningar > Användarkatalog)');
  }
  if (!(await checkRateLimit(`scim:${row.hash.slice(0, 16)}`, 600, 60_000))) {
    return scimError(429, 'För många anrop');
  }
  return null;
}

// ---------- Användare ----------

interface UserRow {
  id: string;
  email: string;
  name: string | null;
  external_id: string | null;
  disabled: number;
  created_at: Date | string;
  updated_at: Date | string;
}

const USER_COLS = 'id, email, name, external_id, disabled, created_at, updated_at';

export function toScimUser(u: UserRow) {
  const [givenName, ...rest] = (u.name ?? '').split(' ');
  return {
    schemas: [SCHEMA_USER],
    id: u.id,
    ...(u.external_id && { externalId: u.external_id }),
    userName: u.email,
    displayName: u.name ?? u.email,
    name: { formatted: u.name ?? '', givenName: givenName ?? '', familyName: rest.join(' ') },
    emails: [{ value: u.email, type: 'work', primary: true }],
    active: !u.disabled,
    meta: {
      resourceType: 'User',
      created: new Date(u.created_at).toISOString(),
      lastModified: new Date(u.updated_at).toISOString(),
      location: `${scimBase()}/Users/${u.id}`,
    },
  };
}

export async function getUserRow(id: string): Promise<UserRow | null> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT ${USER_COLS} FROM users WHERE id = ?`,
    [id]
  );
  return (rows[0] as UserRow | undefined) ?? null;
}

/** Enkelt filter: attribut eq "värde" (det Entra och de flesta klienter använder) */
export function parseFilter(
  filter: string | null
): { attr: string; value: string } | null | 'invalid' {
  if (!filter) return null;
  const m = /^\s*([\w.]+(?:\[[^\]]*\])?(?:\.\w+)?)\s+eq\s+"((?:[^"\\]|\\.)*)"\s*$/i.exec(filter);
  return m ? { attr: m[1].toLowerCase(), value: m[2].replace(/\\(.)/g, '$1') } : 'invalid';
}

export async function listUsers(
  filter: { attr: string; value: string } | null,
  startIndex: number,
  count: number
) {
  let where = '';
  let params: string[] = [];
  if (filter) {
    if (['username', 'emails.value', 'emails[type eq "work"].value'].includes(filter.attr)) {
      where = 'WHERE email = ?';
    } else if (filter.attr === 'externalid') {
      where = 'WHERE external_id = ?';
    } else if (filter.attr === 'id') {
      where = 'WHERE id = ?';
    } else {
      return { users: [], total: 0 };
    }
    params = [filter.value];
  }
  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS n FROM users ${where}`,
    params
  );
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT ${USER_COLS} FROM users ${where} ORDER BY created_at LIMIT ${Math.max(0, count)} OFFSET ${Math.max(0, startIndex - 1)}`,
    params
  );
  return { users: rows as UserRow[], total: Number(countRows[0].n) };
}

interface ScimUserInput {
  userName?: string;
  externalId?: string;
  displayName?: string;
  active?: boolean | string;
  name?: { givenName?: string; familyName?: string; formatted?: string };
  emails?: { value?: string; primary?: boolean; type?: string }[];
}

const asBool = (v: unknown) => (typeof v === 'string' ? v.toLowerCase() === 'true' : Boolean(v));

/** Personnumret som 12 siffror; tomt eller ogiltigt värde blir null (tömmer kontots personnummer) */
const asPersonalNumber = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? parsePersonnummer(String(v)) : null);

/** Schema-URN och attributnamn ur "urn:...:User:employeeNumber"; ett kärnattribut har inget schema */
function splitAttr(attr: string): { schema: string | null; name: string } {
  const i = attr.lastIndexOf(':');
  return attr.toLowerCase().startsWith('urn:') && i > 0
    ? { schema: attr.slice(0, i), name: attr.slice(i + 1) }
    : { schema: null, name: attr };
}

const getCi = (obj: unknown, key: string): unknown => {
  if (!obj || typeof obj !== 'object') return undefined;
  const hit = Object.keys(obj).find((k) => k.toLowerCase() === key.toLowerCase());
  return hit === undefined ? undefined : (obj as Record<string, unknown>)[hit];
};

/**
 * Personnumret i en SCIM-resurs (POST/PUT, eller ett PATCH-värde utan sökväg) enligt inställt
 * attribut. undefined: attributet finns inte i resursen.
 */
export function personalNumberFrom(resource: unknown, attr: string): string | null | undefined {
  if (!attr) return undefined;
  const { schema, name } = splitAttr(attr);
  // Hela sökvägen som nyckel (Entra skickar så i PATCH utan sökväg), annars nästlat under schemat
  const value = getCi(resource, attr) ?? (schema ? getCi(getCi(resource, schema), name) : getCi(resource, name));
  return value === undefined ? undefined : asPersonalNumber(value);
}

async function personalNumberAttr(): Promise<string> {
  return (await getSettings('directory')).scim.personalNumberAttr;
}

/** E-post: primär/work-adress, annars userName om den ser ut som en adress (Entra skickar UPN) */
function emailOf(input: ScimUserInput): string {
  const email =
    input.emails?.find((e) => e.primary)?.value ??
    input.emails?.find((e) => e.type === 'work')?.value ??
    input.emails?.[0]?.value;
  return (email ?? (input.userName?.includes('@') ? input.userName : '') ?? '')
    .trim()
    .toLowerCase();
}

function nameOf(input: ScimUserInput): string | null {
  const full = [input.name?.givenName, input.name?.familyName].filter(Boolean).join(' ');
  // Första icke-tomma; tomma strängar räknas som saknade
  return (
    [full, input.name?.formatted, input.displayName].map((v) => v?.trim()).find(Boolean) ?? null
  );
}

export class ScimConflictError extends Error {}

export async function createScimUser(input: ScimUserInput): Promise<UserRow> {
  const email = emailOf(input);
  if (!email.includes('@'))
    throw new Error('userName eller emails måste innehålla en e-postadress');
  const [existing] = await pool.execute<RowDataPacket[]>('SELECT id FROM users WHERE email = ?', [
    email,
  ]);
  if (existing.length > 0) throw new ScimConflictError(`Användaren ${email} finns redan`);

  const { defaultRole } = await getSettings('roles');
  const roles = await loadRoleMappings();
  const roleId = (roles.find((r) => r.name === defaultRole) ??
    roles.find((r) => r.name === 'Medarbetare'))!.id;
  const id = randomUUID();
  await pool.execute(
    `INSERT INTO users (id, email, name, azure_id, role_id, source, external_id, role_source, disabled, personal_number)
     VALUES (?, ?, ?, NULL, ?, 'scim', ?, 'groups', ?, ?)`,
    [
      id,
      email,
      nameOf(input),
      roleId,
      input.externalId ?? null,
      input.active === undefined || asBool(input.active) ? 0 : 1,
      personalNumberFrom(input, await personalNumberAttr()) ?? null,
    ]
  );
  return (await getUserRow(id))!;
}

/** Fullständig ersättning (PUT) */
export async function replaceScimUser(id: string, input: ScimUserInput): Promise<void> {
  const email = emailOf(input);
  const attr = await personalNumberAttr();
  await applyUserChanges(id, {
    // Fullständig ersättning: saknas attributet i resursen töms personnumret
    ...(attr && { personalNumber: personalNumberFrom(input, attr) ?? null }),
    ...(email.includes('@') && { email }),
    name: nameOf(input),
    externalId: input.externalId ?? null,
    ...(input.active !== undefined && { active: asBool(input.active) }),
  });
}

interface UserChanges {
  email?: string;
  name?: string | null;
  externalId?: string | null;
  active?: boolean;
  personalNumber?: string | null;
}

async function applyUserChanges(id: string, c: UserChanges) {
  const set: string[] = [];
  const params: (string | number | null)[] = [];
  if (c.email !== undefined) set.push('email = ?') && params.push(c.email);
  if (c.name !== undefined) set.push('name = ?') && params.push(c.name);
  if (c.externalId !== undefined) set.push('external_id = ?') && params.push(c.externalId);
  if (c.personalNumber !== undefined) set.push('personal_number = ?') && params.push(c.personalNumber);
  if (c.active !== undefined)
    set.push('disabled = ?, disabled_by_sync = ?') &&
      params.push(c.active ? 0 : 1, c.active ? 0 : 1);
  if (set.length === 0) return;
  try {
    await pool.execute(`UPDATE users SET ${set.join(', ')} WHERE id = ?`, [...params, id]);
  } catch (error) {
    if ((error as { code?: string }).code === 'ER_DUP_ENTRY')
      throw new ScimConflictError('E-postadressen används av ett annat konto');
    throw error;
  }
}

interface PatchOperation {
  op: string;
  path?: string;
  value?: unknown;
}

/** PATCH (RFC 7644 3.5.2): de attribut som provisionering använder */
export async function patchScimUser(id: string, operations: PatchOperation[]): Promise<void> {
  const changes: UserChanges = {};
  let given: string | undefined;
  let family: string | undefined;
  const pnrAttr = (await personalNumberAttr()).toLowerCase();
  const assign = (path: string, value: unknown) => {
    const p = path.toLowerCase();
    if (pnrAttr && p === pnrAttr) changes.personalNumber = asPersonalNumber(value);
    else if (p === 'active') changes.active = asBool(value);
    else if (p === 'username' || p.startsWith('emails')) {
      const v = String(value ?? '')
        .trim()
        .toLowerCase();
      if (v.includes('@')) changes.email = v;
    } else if (p === 'externalid') changes.externalId = value === null ? null : String(value);
    else if (p === 'displayname') changes.name ??= String(value ?? '');
    else if (p === 'name.givenname') given = String(value ?? '');
    else if (p === 'name.familyname') family = String(value ?? '');
  };
  for (const op of operations) {
    const kind = op.op.toLowerCase();
    if (kind === 'remove') {
      if (op.path?.toLowerCase() === 'externalid') changes.externalId = null;
      if (pnrAttr && op.path?.toLowerCase() === pnrAttr) changes.personalNumber = null;
      continue;
    }
    if (kind !== 'add' && kind !== 'replace') continue;
    if (op.path) assign(op.path, op.value);
    else if (op.value && typeof op.value === 'object') {
      for (const [k, v] of Object.entries(op.value as Record<string, unknown>)) {
        if (pnrAttr && k.toLowerCase() === splitAttr(pnrAttr).schema && v && typeof v === 'object') {
          // Utökningsschemat som objekt: { "urn:...:User": { employeeNumber: "..." } }
          const pnr = personalNumberFrom({ [k]: v }, pnrAttr);
          if (pnr !== undefined) changes.personalNumber = pnr;
        } else if (k === 'name' && v && typeof v === 'object') {
          const n = v as { givenName?: string; familyName?: string };
          given = n.givenName ?? given;
          family = n.familyName ?? family;
        } else assign(k, v);
      }
    }
  }
  if (given !== undefined || family !== undefined) {
    const current = await getUserRow(id);
    const [g0, ...f0] = (current?.name ?? '').split(' ');
    changes.name = [given ?? g0, family ?? f0.join(' ')].filter(Boolean).join(' ');
  }
  await applyUserChanges(id, changes);
}

/** DELETE: inaktivera (standard) eller ta bort; ett konto med historik inaktiveras alltid */
export async function deprovisionScimUser(id: string): Promise<void> {
  const { scim } = await getSettings('directory');
  if (scim.deprovision === 'delete') {
    try {
      await pool.execute('DELETE FROM users WHERE id = ?', [id]);
      return;
    } catch {
      // Refereras av ärenden m.m.: inaktivera i stället för att förlora historiken
    }
  }
  await applyUserChanges(id, { active: false });
}

// ---------- Grupper ----------

interface GroupRow {
  id: string;
  display_name: string;
  external_id: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export async function toScimGroup(g: GroupRow) {
  const [members] = await pool.execute<RowDataPacket[]>(
    'SELECT u.id, u.email FROM scim_group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ?',
    [g.id]
  );
  return {
    schemas: [SCHEMA_GROUP],
    id: g.id,
    ...(g.external_id && { externalId: g.external_id }),
    displayName: g.display_name,
    members: members.map((m) => ({
      value: m.id,
      display: m.email,
      $ref: `${scimBase()}/Users/${m.id}`,
    })),
    meta: {
      resourceType: 'Group',
      created: new Date(g.created_at).toISOString(),
      lastModified: new Date(g.updated_at).toISOString(),
      location: `${scimBase()}/Groups/${g.id}`,
    },
  };
}

export async function getGroupRow(id: string): Promise<GroupRow | null> {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT * FROM scim_groups WHERE id = ?', [
    id,
  ]);
  return (rows[0] as GroupRow | undefined) ?? null;
}

export async function listGroups(
  filter: { attr: string; value: string } | null,
  startIndex: number,
  count: number
) {
  let where = '';
  let params: string[] = [];
  if (filter) {
    const col = { displayname: 'display_name', externalid: 'external_id', id: 'id' }[filter.attr];
    if (!col) return { groups: [], total: 0 };
    where = `WHERE ${col} = ?`;
    params = [filter.value];
  }
  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS n FROM scim_groups ${where}`,
    params
  );
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT * FROM scim_groups ${where} ORDER BY display_name LIMIT ${Math.max(0, count)} OFFSET ${Math.max(0, startIndex - 1)}`,
    params
  );
  return { groups: rows as GroupRow[], total: Number(countRows[0].n) };
}

const memberIds = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value])
    .map((m) => (m as { value?: string })?.value)
    .filter((v): v is string => Boolean(v));

async function setMembers(groupId: string, add: string[], remove: string[] | 'all') {
  const touched = new Set<string>(add);
  if (remove === 'all') {
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT user_id FROM scim_group_members WHERE group_id = ?',
      [groupId]
    );
    for (const r of rows) touched.add(r.user_id as string);
    await pool.execute('DELETE FROM scim_group_members WHERE group_id = ?', [groupId]);
  } else {
    for (const userId of remove) {
      await pool.execute('DELETE FROM scim_group_members WHERE group_id = ? AND user_id = ?', [
        groupId,
        userId,
      ]);
      touched.add(userId);
    }
  }
  for (const userId of add) {
    if (await getUserRow(userId)) {
      await pool.execute(
        'INSERT IGNORE INTO scim_group_members (group_id, user_id) VALUES (?, ?)',
        [groupId, userId]
      );
    }
  }
  await recomputeRoles([...touched]);
}

export async function createScimGroup(input: {
  displayName?: string;
  externalId?: string;
  members?: unknown;
}): Promise<GroupRow> {
  if (!input.displayName) throw new Error('displayName saknas');
  const [existing] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM scim_groups WHERE display_name = ?',
    [input.displayName]
  );
  if (existing.length > 0) throw new ScimConflictError(`Gruppen ${input.displayName} finns redan`);
  const id = randomUUID();
  await pool.execute('INSERT INTO scim_groups (id, display_name, external_id) VALUES (?, ?, ?)', [
    id,
    input.displayName,
    input.externalId ?? null,
  ]);
  await setMembers(id, memberIds(input.members ?? []), []);
  return (await getGroupRow(id))!;
}

export async function replaceScimGroup(
  id: string,
  input: { displayName?: string; externalId?: string; members?: unknown }
) {
  if (input.displayName)
    await pool.execute('UPDATE scim_groups SET display_name = ? WHERE id = ?', [
      input.displayName,
      id,
    ]);
  if (input.externalId !== undefined)
    await pool.execute('UPDATE scim_groups SET external_id = ? WHERE id = ?', [
      input.externalId,
      id,
    ]);
  await setMembers(id, memberIds(input.members ?? []), 'all');
}

export async function patchScimGroup(id: string, operations: PatchOperation[]) {
  for (const op of operations) {
    const kind = op.op.toLowerCase();
    const path = op.path ?? '';
    // remove med filter: members[value eq "id"]
    const filtered = /^members\[value eq "([^"]+)"\]$/i.exec(path)?.[1];
    if (kind === 'add' && path.toLowerCase() === 'members')
      await setMembers(id, memberIds(op.value), []);
    else if (kind === 'remove' && filtered) await setMembers(id, [], [filtered]);
    else if (kind === 'remove' && path.toLowerCase() === 'members') {
      await setMembers(id, [], op.value === undefined ? 'all' : memberIds(op.value));
    } else if (kind === 'replace' && path.toLowerCase() === 'members') {
      await setMembers(id, memberIds(op.value), 'all');
    } else if (
      kind === 'replace' &&
      (path.toLowerCase() === 'displayname' || (!path && op.value))
    ) {
      const name = path ? op.value : (op.value as { displayName?: string }).displayName;
      if (typeof name === 'string' && name) {
        await pool.execute('UPDATE scim_groups SET display_name = ? WHERE id = ?', [name, id]);
        await recomputeGroupMembers(id);
      }
    }
  }
}

export async function deleteScimGroup(id: string) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT user_id FROM scim_group_members WHERE group_id = ?',
    [id]
  );
  await pool.execute('DELETE FROM scim_groups WHERE id = ?', [id]);
  await recomputeRoles(rows.map((r) => r.user_id as string));
}

async function recomputeGroupMembers(groupId: string) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT user_id FROM scim_group_members WHERE group_id = ?',
    [groupId]
  );
  await recomputeRoles(rows.map((r) => r.user_id as string));
}

/**
 * Sätter roll från SCIM-grupper (namn, externt id och id) för användare vars roll styrs av grupper.
 * Görs bara när någon roll har grupper konfigurerade.
 */
export async function recomputeRoles(userIds: string[]) {
  if (userIds.length === 0) return;
  const roles = await loadRoleMappings();
  if (!roles.some((r) => r.groups.length > 0)) return;
  const { defaultRole } = await getSettings('roles');
  const fallback =
    roles.find((r) => r.name === defaultRole) ?? roles.find((r) => r.name === 'Medarbetare');
  for (const userId of userIds) {
    const [groups] = await pool.execute<RowDataPacket[]>(
      `SELECT g.id, g.display_name, g.external_id FROM scim_group_members m JOIN scim_groups g ON g.id = m.group_id WHERE m.user_id = ?`,
      [userId]
    );
    const names = groups.flatMap((g) => [
      g.display_name as string,
      g.id as string,
      ...(g.external_id ? [g.external_id as string] : []),
    ]);
    const role = pickRole(names, roles) ?? fallback;
    if (role) {
      await pool.execute("UPDATE users SET role_id = ? WHERE id = ? AND role_source = 'groups'", [
        role.id,
        userId,
      ]);
    }
  }
}

/** Startindex och antal från query (1-baserat, max 200 per sida) */
export function paging(req: NextRequest): { startIndex: number; count: number } {
  const startIndex = Math.max(1, Number(req.nextUrl.searchParams.get('startIndex')) || 1);
  const count = Math.min(
    200,
    Math.max(0, Number(req.nextUrl.searchParams.get('count') ?? 100) || 0)
  );
  return { startIndex, count };
}
