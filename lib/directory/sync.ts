import { randomUUID } from 'crypto';
import { getRedis } from '@/lib/cache';
import pool from '@/lib/db';
import { syncCodesFromDirectory } from '@/lib/responsibility/sync';
import type { DirectorySettings } from '@/lib/settings/schema';
import { getSettings } from '@/lib/settings/store';
import { readDirectory } from './ldap';
import { planSync, type Account, type MissingPolicy, type SyncPlan } from './plan';
import { loadRoleMappings, type RoleMapping } from './roles';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * LDAP-synk: skapar och uppdaterar konton från katalogen och sätter roll från grupper.
 * Ett synkat konto som inte längre finns i katalogen markeras som saknat och inaktiveras eller
 * tas bort efter inställt antal dagar; kommer det tillbaka aktiveras det igen. Konton som fanns
 * före synken (källa "idp") kopplas och får roller, men inaktiveras eller tas aldrig bort av synken.
 */

export { planSync, type Account, type MissingPolicy, type PlanInput, type SyncPlan } from './plan';

export async function loadAccounts(): Promise<Account[]> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, email, name, external_id, ldap_dn, personal_number, phone, source, role_id, role_source, disabled, disabled_by_sync, missing_since FROM users`
  );
  return rows.map((r) => ({
    id: r.id as string,
    email: r.email as string,
    name: (r.name as string | null) ?? null,
    externalId: (r.external_id as string | null) ?? null,
    ldapDn: (r.ldap_dn as string | null) ?? null,
    personalNumber: (r.personal_number as string | null) ?? null,
    phone: (r.phone as string | null) ?? null,
    source: r.source as Account['source'],
    roleId: r.role_id as number,
    roleSource: r.role_source as Account['roleSource'],
    disabled: Boolean(r.disabled),
    disabledBySync: Boolean(r.disabled_by_sync),
    missingSince: r.missing_since ? new Date(r.missing_since as string) : null,
  }));
}

async function defaultRoleId(roles: RoleMapping[]): Promise<number> {
  const { defaultRole } = await getSettings('roles');
  const role = roles.find((r) => r.name === defaultRole) ?? roles.find((r) => r.name === 'Medarbetare');
  if (!role) throw new Error('Standardrollen finns inte');
  return role.id;
}

export interface SyncCounts {
  found: number;
  skipped: number;
  created: number;
  updated: number;
  returned: number;
  missing: number;
  disabled: number;
  deleted: number;
  /** Konton som skulle tas bort men har historik (ärenden m.m.) och därför inaktiverades */
  keptForHistory: number;
}

export interface SyncStatus {
  startedAt: string;
  finishedAt: string;
  ok: boolean;
  error?: string;
  trigger: 'manual' | 'schedule';
  counts?: SyncCounts;
}

/** Planen mot katalogen, utan ändringar ("Förhandsgranska") */
export async function previewLdapSync(settings?: DirectorySettings) {
  settings ??= await getSettings('directory');
  // Ansvarskoder från LDAP läses i samma sökning
  const codes = await getSettings('responsibilityCodes');
  const { phone } = await getSettings('attributeSync');
  const { users, skipped } = await readDirectory(
    settings.ldap,
    codes.source === 'ldap' ? codes.ldap : undefined,
    phone.source === 'ldap' ? phone.ldapAttribute : undefined
  );
  const roles = await loadRoleMappings();
  const plan = planSync({
    existing: await loadAccounts(),
    found: users,
    policy: policyFrom(settings),
    roles,
    defaultRoleId: await defaultRoleId(roles),
  });
  return { plan, found: users.length, skipped, roles, users };
}

function policyFrom(settings: DirectorySettings): MissingPolicy {
  return { action: settings.ldap.sync.missingAction, graceDays: settings.ldap.sync.missingDays, now: new Date() };
}

async function applySync(plan: SyncPlan): Promise<Omit<SyncCounts, 'found' | 'skipped'>> {
  const counts = { created: 0, updated: 0, returned: 0, missing: 0, disabled: 0, deleted: 0, keptForHistory: 0 };
  for (const { user, roleId } of plan.create) {
    await pool.execute(
      `INSERT INTO users (id, email, name, azure_id, role_id, source, external_id, ldap_dn, role_source, personal_number, phone)
       VALUES (?, ?, ?, NULL, ?, 'ldap', ?, ?, 'groups', ?, ?)`,
      [randomUUID(), user.email, user.name, roleId, user.externalId, user.dn, user.personalNumber ?? null, user.phone ?? null]
    );
    counts.created++;
  }
  for (const { id, changes } of plan.update) {
    // [kolumn, värde]; bara ändrade fält uppdateras
    const columns: [string, string | number | null | undefined][] = [
      ['email', changes.email],
      ['name', changes.name],
      ['external_id', changes.externalId],
      ['ldap_dn', changes.ldapDn],
      ['role_id', changes.roleId],
      ['personal_number', changes.personalNumber],
      ['phone', changes.phone],
    ];
    const set = columns.filter(([, v]) => v !== undefined);
    await pool.execute(`UPDATE users SET ${set.map(([k]) => `${k} = ?`).join(', ')} WHERE id = ?`, [
      ...set.map(([, v]) => v as string | number | null),
      id,
    ]);
    counts.updated++;
  }
  for (const { id, enable } of plan.returned) {
    await pool.execute(
      `UPDATE users SET missing_since = NULL${enable ? ', disabled = 0, disabled_by_sync = 0' : ''} WHERE id = ?`,
      [id]
    );
    counts.returned++;
  }
  for (const { id } of plan.markMissing) {
    await pool.execute('UPDATE users SET missing_since = NOW() WHERE id = ? AND missing_since IS NULL', [id]);
    counts.missing++;
  }
  for (const { id } of plan.disable) {
    await pool.execute('UPDATE users SET disabled = 1, disabled_by_sync = 1 WHERE id = ?', [id]);
    counts.disabled++;
  }
  for (const { id } of plan.remove) {
    try {
      await pool.execute("DELETE FROM users WHERE id = ? AND source = 'ldap'", [id]);
      counts.deleted++;
    } catch {
      // Refereras av ärenden, historik m.m.: inaktivera i stället för att förlora historiken
      await pool.execute('UPDATE users SET disabled = 1, disabled_by_sync = 1 WHERE id = ?', [id]);
      counts.keptForHistory++;
    }
  }
  return counts;
}

const LOCK_KEY = 'ldap-sync-lock';
const LOCK_MS = 15 * 60 * 1000;
const STATUS_NAME = 'ldap_sync_status';

export async function getSyncStatus(): Promise<SyncStatus | null> {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT value FROM system_settings WHERE name = ?', [STATUS_NAME]);
  return rows[0] ? (JSON.parse(rows[0].value as string) as SyncStatus) : null;
}

async function saveStatus(status: SyncStatus) {
  await pool.execute(
    `INSERT INTO system_settings (name, value, updated_by) VALUES (?, ?, 'ldap-sync')
     ON DUPLICATE KEY UPDATE value = VALUES(value), updated_by = VALUES(updated_by)`,
    [STATUS_NAME, JSON.stringify(status)]
  );
}

export class SyncBusyError extends Error {
  constructor() {
    super('En synk pågår redan');
  }
}

/**
 * Kör en synk med sparade inställningar. Ett Redis-lås gör att bara en app-instans synkar åt gången.
 */
export async function runLdapSync(trigger: SyncStatus['trigger']): Promise<SyncStatus> {
  const redis = getRedis();
  const token = randomUUID();
  if (redis && (await redis.set(LOCK_KEY, token, 'PX', LOCK_MS, 'NX')) !== 'OK') throw new SyncBusyError();

  const startedAt = new Date().toISOString();
  let status: SyncStatus;
  try {
    const { plan, found, skipped, users } = await previewLdapSync();
    const applied = await applySync(plan);
    // Efter kontona, så att nya chefer får sina koder i samma körning
    if (users.some((u) => u.responsibilityCodes)) await syncCodesFromDirectory(users);
    status = { startedAt, finishedAt: new Date().toISOString(), ok: true, trigger, counts: { found, skipped, ...applied } };
  } catch (error) {
    status = { startedAt, finishedAt: new Date().toISOString(), ok: false, trigger, error: (error as Error).message };
    console.error('LDAP sync failed:', error);
  } finally {
    if (redis && (await redis.get(LOCK_KEY)) === token) await redis.del(LOCK_KEY);
  }
  await saveStatus(status);
  if (status.ok) console.warn(`LDAP sync (${trigger}): ${JSON.stringify(status.counts)}`);
  return status;
}

/** Startar schemalagd synk; körs från instrumentation.ts en gång per serverinstans */
export function startLdapScheduler() {
  const flag = globalThis as { ldapSchedulerStarted?: boolean };
  if (flag.ldapSchedulerStarted) return;
  flag.ldapSchedulerStarted = true;

  const tick = async () => {
    try {
      const settings = await getSettings('directory');
      if (settings.lifecycle !== 'ldap') return;
      const last = await getSyncStatus();
      const due = !last || Date.now() - new Date(last.startedAt).getTime() >= settings.ldap.sync.intervalMinutes * 60_000;
      if (due) await runLdapSync('schedule');
    } catch (error) {
      if (!(error instanceof SyncBusyError)) console.error('LDAP scheduler:', error);
    }
  };
  setInterval(() => void tick(), 60_000).unref();
}
