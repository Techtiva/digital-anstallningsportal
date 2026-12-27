import { randomUUID } from 'crypto';
import { getRedis, invalidateCachePattern } from '@/lib/cache';
import pool from '@/lib/db';
import type { DirectoryUser } from '@/lib/directory/ldap';
import { maskPersonnummer } from '@/lib/personnummer';
import type { ResponsibilityCodeSettings } from '@/lib/settings/schema';
import { getSettings } from '@/lib/settings/store';
import { fetchAllPages } from './api';
import { collectApiManagers, planCodes, type CodeEntry, type CodePlan, type CodeSource, type ExistingCode } from './plan';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';

/**
 * Synk av chefers ansvarskoder. Från LDAP sker den i samma körning som användarsynken; från API:t
 * hämtas koderna enligt schema (Redis-lås: en instans åt gången) eller med "Synka nu".
 */

export interface CodeSyncCounts {
  /** Chefer i källan */
  managers: number;
  /** ...som matchade ett aktivt konto */
  matched: number;
  /** ...utan matchande konto (API: inget konto med personnumret) */
  unmatched: number;
  /** API: ogiltiga personnummer i svaret */
  invalid: number;
  inserted: number;
  updated: number;
  deactivated: number;
}

export interface CodeSyncStatus {
  startedAt: string;
  finishedAt: string;
  ok: boolean;
  error?: string;
  trigger: 'manual' | 'schedule' | 'ldap';
  source: CodeSource;
  counts?: CodeSyncCounts;
  /** Några personnummer utan konto, maskerade (ÅÅÅÅMMDD-XXXX) */
  unmatchedSample?: string[];
}

const STATUS_NAME = 'respcode_sync_status';
const LOCK_KEY = 'respcode-sync-lock';
const LOCK_MS = 15 * 60 * 1000;

export class CodeSyncBusyError extends Error {
  constructor() {
    super('En synk av ansvarskoder pågår redan');
  }
}

export async function loadExisting(): Promise<ExistingCode[]> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT id, user_id, responsibility_code, name, description, active, source FROM responsibility_codes'
  );
  return rows.map((r) => ({
    id: r.id as number,
    userId: r.user_id as string,
    code: r.responsibility_code as string,
    name: r.name as string,
    description: (r.description as string | null) ?? null,
    active: Boolean(r.active),
    source: r.source as string,
  }));
}

export async function applyPlan(plan: CodePlan, source: CodeSource): Promise<void> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    for (const { userId, entry } of plan.insert) {
      await connection.execute(
        `INSERT INTO responsibility_codes (user_id, code, name, responsibility_code, description, active, source)
         VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [userId, entry.code, entry.name, entry.code, entry.description, source]
      );
    }
    for (const { id, entry } of plan.update) {
      await connection.execute(
        'UPDATE responsibility_codes SET name = ?, description = ?, active = 1, source = ? WHERE id = ?',
        [entry.name, entry.description, source, id]
      );
    }
    for (const { id } of plan.deactivate) {
      await connection.execute<ResultSetHeader>('UPDATE responsibility_codes SET active = 0 WHERE id = ?', [id]);
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  // Formulärets listor cachas per användare
  await invalidateCachePattern('ref:responsibility-codes:*');
  await invalidateCachePattern('ref:unit:*');
}

export async function getCodeSyncStatus(): Promise<CodeSyncStatus | null> {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT value FROM system_settings WHERE name = ?', [STATUS_NAME]);
  return rows[0] ? (JSON.parse(rows[0].value as string) as CodeSyncStatus) : null;
}

export async function saveCodeStatus(status: CodeSyncStatus) {
  await pool.execute(
    `INSERT INTO system_settings (name, value, updated_by) VALUES (?, ?, 'respcode-sync')
     ON DUPLICATE KEY UPDATE value = VALUES(value), updated_by = VALUES(updated_by)`,
    [STATUS_NAME, JSON.stringify(status)]
  );
}

// ---------- API ----------

export interface ApiPreview {
  counts: CodeSyncCounts;
  unmatchedSample: string[];
  desired: Map<string, CodeEntry[]>;
  plan: CodePlan;
}

/** Hämtar från API:t och räknar ut planen, utan att ändra något ("Testa hämtning") */
export async function previewApiCodes(settings: ResponsibilityCodeSettings): Promise<ApiPreview> {
  const { byPersonalNumber, invalidPersonalNumbers } = collectApiManagers(await fetchAllPages(settings.api));
  if (byPersonalNumber.size === 0) throw new Error('API:t returnerade inga chefer med giltigt personnummer');

  // Aktiva konton med personnummer (synkat från LDAP/SCIM)
  const [users] = await pool.execute<RowDataPacket[]>(
    'SELECT id, personal_number FROM users WHERE disabled = 0 AND personal_number IS NOT NULL'
  );
  const userByPnr = new Map(users.map((u) => [u.personal_number as string, u.id as string]));
  const desired = new Map<string, CodeEntry[]>();
  const unmatched: string[] = [];
  for (const [pnr, codes] of byPersonalNumber) {
    const userId = userByPnr.get(pnr);
    if (userId) desired.set(userId, codes);
    else unmatched.push(pnr);
  }
  // Annars skulle alla synkade koder inaktiveras, t.ex. om personnumren ännu inte synkats
  if (desired.size === 0) {
    throw new Error('Ingen chef i svaret matchade ett konto med personnummer; kontrollera att personnummer synkas från användarkatalogen');
  }

  const plan = planCodes(await loadExisting(), desired, 'api');
  return {
    counts: {
      managers: byPersonalNumber.size,
      matched: desired.size,
      unmatched: unmatched.length,
      invalid: invalidPersonalNumbers,
      inserted: plan.insert.length,
      updated: plan.update.length,
      deactivated: plan.deactivate.length,
    },
    unmatchedSample: unmatched.slice(0, 5).map(maskPersonnummer),
    desired,
    plan,
  };
}

/** Hämtar från API:t och uppdaterar koderna. Ett Redis-lås gör att bara en instans synkar åt gången. */
export async function runApiCodeSync(trigger: 'manual' | 'schedule'): Promise<CodeSyncStatus> {
  const redis = getRedis();
  const token = randomUUID();
  if (redis && (await redis.set(LOCK_KEY, token, 'PX', LOCK_MS, 'NX')) !== 'OK') throw new CodeSyncBusyError();

  const startedAt = new Date().toISOString();
  let status: CodeSyncStatus;
  try {
    const preview = await previewApiCodes(await getSettings('responsibilityCodes'));
    await applyPlan(preview.plan, 'api');
    status = {
      startedAt,
      finishedAt: new Date().toISOString(),
      ok: true,
      trigger,
      source: 'api',
      counts: preview.counts,
      unmatchedSample: preview.unmatchedSample,
    };
  } catch (error) {
    status = { startedAt, finishedAt: new Date().toISOString(), ok: false, trigger, source: 'api', error: (error as Error).message };
    console.error('Responsibility code sync failed:', (error as Error).message);
  } finally {
    if (redis && (await redis.get(LOCK_KEY)) === token) await redis.del(LOCK_KEY);
  }
  await saveCodeStatus(status);
  if (status.ok) console.warn(`Responsibility code sync (${trigger}): ${JSON.stringify(status.counts)}`);
  return status;
}

// ---------- LDAP ----------

/**
 * Körs av LDAP-synken efter att kontona uppdaterats, med samma katalogsvar. Chefer matchas på
 * e-post (kontot synken just skapat eller uppdaterat). Fel stoppar inte användarsynken.
 */
export async function syncCodesFromDirectory(users: DirectoryUser[]): Promise<void> {
  const startedAt = new Date().toISOString();
  let status: CodeSyncStatus;
  try {
    const [accounts] = await pool.execute<RowDataPacket[]>('SELECT id, email FROM users WHERE disabled = 0');
    const idByEmail = new Map(accounts.map((a) => [(a.email as string).toLowerCase(), a.id as string]));
    const desired = new Map<string, CodeEntry[]>();
    let unmatched = 0;
    for (const u of users) {
      if (!u.responsibilityCodes) continue;
      const id = idByEmail.get(u.email);
      if (id) desired.set(id, u.responsibilityCodes);
      else unmatched++;
    }
    const plan = planCodes(await loadExisting(), desired, 'ldap');
    await applyPlan(plan, 'ldap');
    status = {
      startedAt,
      finishedAt: new Date().toISOString(),
      ok: true,
      trigger: 'ldap',
      source: 'ldap',
      counts: {
        managers: [...desired.values()].filter((c) => c.length > 0).length,
        matched: desired.size,
        unmatched,
        invalid: 0,
        inserted: plan.insert.length,
        updated: plan.update.length,
        deactivated: plan.deactivate.length,
      },
    };
  } catch (error) {
    status = { startedAt, finishedAt: new Date().toISOString(), ok: false, trigger: 'ldap', source: 'ldap', error: (error as Error).message };
    console.error('Responsibility codes from LDAP failed:', error);
  }
  await saveCodeStatus(status);
}

/** Schemalagd hämtning från API:t; körs från instrumentation.ts en gång per serverinstans */
export function startCodeScheduler() {
  const flag = globalThis as { codeSchedulerStarted?: boolean };
  if (flag.codeSchedulerStarted) return;
  flag.codeSchedulerStarted = true;

  const tick = async () => {
    try {
      const settings = await getSettings('responsibilityCodes');
      if (settings.source !== 'api' || !settings.api.url) return;
      const last = await getCodeSyncStatus();
      const lastApi = last?.source === 'api' ? last : null;
      const due = !lastApi || Date.now() - new Date(lastApi.startedAt).getTime() >= settings.api.intervalMinutes * 60_000;
      if (due) await runApiCodeSync('schedule');
    } catch (error) {
      if (!(error instanceof CodeSyncBusyError)) console.error('Responsibility code scheduler:', error);
    }
  };
  setInterval(() => void tick(), 60_000).unref();
}
