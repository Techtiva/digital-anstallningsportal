import { randomUUID } from 'crypto';
import { getRedis } from '@/lib/cache';
import pool from '@/lib/db';
import { planCodes, type CodeEntry, type CodePlan } from '@/lib/responsibility/plan';
import { applyPlan, loadExisting, saveCodeStatus } from '@/lib/responsibility/sync';
import { getSettings } from '@/lib/settings/store';
import { listUsers } from './graph';
import { codesFrom, matchAccounts, phoneFrom, selectFields, type Account } from './map';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * Entra-synken (Microsoft Graph): telefonnummer och/eller ansvarskoder för befintliga konton,
 * enligt Systeminställningar > Telefonnummer och > Ansvarskoder. Skapar inga konton; de kommer
 * från inloggning, LDAP eller SCIM. Ett Redis-lås gör att bara en instans synkar åt gången.
 */

export interface EntraSyncCounts {
  /** Användare i Entra */
  users: number;
  /** ...som matchade ett aktivt konto här */
  matched: number;
  phonesUpdated?: number;
  codes?: { inserted: number; updated: number; deactivated: number };
}

export interface EntraSyncStatus {
  startedAt: string;
  finishedAt: string;
  ok: boolean;
  error?: string;
  trigger: 'manual' | 'schedule';
  phone: boolean;
  codes: boolean;
  counts?: EntraSyncCounts;
}

const STATUS_NAME = 'entra_sync_status';
const LOCK_KEY = 'entra-sync-lock';
const LOCK_MS = 15 * 60 * 1000;

export class EntraSyncBusyError extends Error {
  constructor() {
    super('En Entra-synk pågår redan');
  }
}

/** Vad som ska hämtas från Entra enligt inställningarna; null om inget */
export async function entraSyncScope() {
  const [attrs, codes, entraSync] = await Promise.all([
    getSettings('attributeSync'),
    getSettings('responsibilityCodes'),
    getSettings('entraSync'),
  ]);
  const phone = attrs.phone.source === 'entra' ? attrs.phone.entraAttribute : undefined;
  const codeAttr = codes.source === 'entra' ? codes.entra : undefined;
  return phone || codeAttr ? { phone, codeAttr, intervalMinutes: entraSync.intervalMinutes } : null;
}

interface Preview {
  counts: EntraSyncCounts;
  phoneChanges: { id: string; phone: string | null }[];
  codePlan: CodePlan | null;
}

/** Hämtar från Graph och räknar ut ändringarna, utan att ändra något */
export async function previewEntraSync(): Promise<Preview> {
  const scope = await entraSyncScope();
  if (!scope) throw new Error('Varken telefonnummer eller ansvarskoder hämtas från Entra');

  const { entra } = await getSettings('auth');
  const graphUsers = await listUsers(entra, selectFields({ phone: scope.phone, codes: scope.codeAttr?.attribute }));
  if (graphUsers.length === 0) throw new Error('Graph returnerade inga användare');

  const [rows] = await pool.execute<RowDataPacket[]>('SELECT id, email, azure_id, phone FROM users WHERE disabled = 0');
  const accounts: Account[] = rows.map((r) => ({ id: r.id as string, email: r.email as string, azureId: (r.azure_id as string | null) ?? null }));
  const matched = matchAccounts(graphUsers, accounts);
  // Annars skulle alla synkade koder inaktiveras, t.ex. om e-postadresserna inte stämmer
  if (matched.size === 0) throw new Error('Ingen användare i Entra matchade ett konto här (på Entra-id eller e-post)');

  const phoneChanges: Preview['phoneChanges'] = [];
  if (scope.phone) {
    const current = new Map(rows.map((r) => [r.id as string, (r.phone as string | null) ?? null]));
    for (const [id, user] of matched) {
      const phone = phoneFrom(user, scope.phone);
      if (current.get(id) !== phone) phoneChanges.push({ id, phone });
    }
  }

  let codePlan: CodePlan | null = null;
  if (scope.codeAttr) {
    const desired = new Map<string, CodeEntry[]>();
    for (const [id, user] of matched) desired.set(id, codesFrom(user, scope.codeAttr));
    codePlan = planCodes(await loadExisting(), desired, 'entra');
  }

  return {
    counts: {
      users: graphUsers.length,
      matched: matched.size,
      ...(scope.phone && { phonesUpdated: phoneChanges.length }),
      ...(codePlan && {
        codes: { inserted: codePlan.insert.length, updated: codePlan.update.length, deactivated: codePlan.deactivate.length },
      }),
    },
    phoneChanges,
    codePlan,
  };
}

export async function getEntraSyncStatus(): Promise<EntraSyncStatus | null> {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT value FROM system_settings WHERE name = ?', [STATUS_NAME]);
  return rows[0] ? (JSON.parse(rows[0].value as string) as EntraSyncStatus) : null;
}

async function saveStatus(status: EntraSyncStatus) {
  await pool.execute(
    `INSERT INTO system_settings (name, value, updated_by) VALUES (?, ?, 'entra-sync')
     ON DUPLICATE KEY UPDATE value = VALUES(value), updated_by = VALUES(updated_by)`,
    [STATUS_NAME, JSON.stringify(status)]
  );
}

export async function runEntraSync(trigger: EntraSyncStatus['trigger']): Promise<EntraSyncStatus> {
  const redis = getRedis();
  const token = randomUUID();
  if (redis && (await redis.set(LOCK_KEY, token, 'PX', LOCK_MS, 'NX')) !== 'OK') throw new EntraSyncBusyError();

  const startedAt = new Date().toISOString();
  const scope = await entraSyncScope();
  let status: EntraSyncStatus;
  try {
    const preview = await previewEntraSync();
    for (const { id, phone } of preview.phoneChanges) {
      await pool.execute('UPDATE users SET phone = ? WHERE id = ?', [phone, id]);
    }
    if (preview.codePlan) await applyPlan(preview.codePlan, 'entra');
    status = { startedAt, finishedAt: new Date().toISOString(), ok: true, trigger, phone: Boolean(scope?.phone), codes: Boolean(scope?.codeAttr), counts: preview.counts };
  } catch (error) {
    status = {
      startedAt,
      finishedAt: new Date().toISOString(),
      ok: false,
      trigger,
      phone: Boolean(scope?.phone),
      codes: Boolean(scope?.codeAttr),
      error: (error as Error).message,
    };
    console.error('Entra sync failed:', (error as Error).message);
  } finally {
    if (redis && (await redis.get(LOCK_KEY)) === token) await redis.del(LOCK_KEY);
  }
  await saveStatus(status);

  // Ansvarskodssidan visar sin egen status
  if (status.codes) {
    await saveCodeStatus({
      startedAt: status.startedAt,
      finishedAt: status.finishedAt,
      ok: status.ok,
      error: status.error,
      trigger: status.trigger,
      source: 'entra',
      ...(status.counts?.codes && {
        counts: {
          managers: status.counts.matched,
          matched: status.counts.matched,
          unmatched: status.counts.users - status.counts.matched,
          invalid: 0,
          ...status.counts.codes,
        },
      }),
    });
  }
  if (status.ok) console.warn(`Entra sync (${trigger}): ${JSON.stringify(status.counts)}`);
  return status;
}

/** Schemalagd Entra-synk; körs från instrumentation.ts en gång per serverinstans */
export function startEntraScheduler() {
  const flag = globalThis as { entraSchedulerStarted?: boolean };
  if (flag.entraSchedulerStarted) return;
  flag.entraSchedulerStarted = true;

  const tick = async () => {
    try {
      const scope = await entraSyncScope();
      if (!scope) return;
      const last = await getEntraSyncStatus();
      const due = !last || Date.now() - new Date(last.startedAt).getTime() >= scope.intervalMinutes * 60_000;
      if (due) await runEntraSync('schedule');
    } catch (error) {
      if (!(error instanceof EntraSyncBusyError)) console.error('Entra scheduler:', error);
    }
  };
  setInterval(() => void tick(), 60_000).unref();
}
