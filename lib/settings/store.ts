import { getRedis } from '@/lib/cache';
import pool from '@/lib/db';
import { env } from '@/lib/env';
import { decryptSecret, encryptSecret } from './crypto';
import { fallbacks, sections, type SectionName, type SectionValue } from './schema';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * Läsning och sparande av systeminställningar. Varje instans cachar värdena; en versionsräknare
 * i Redis (ökas vid varje sparande) gör att alla instanser läser om inom VERSION_CHECK_MS.
 */

const VERSION_KEY = 'settings:version';
const VERSION_CHECK_MS = 3000;

interface Cached {
  value: unknown;
  source: 'db' | 'default';
  updatedAt: string | null;
  updatedBy: string | null;
}

const cache = new Map<SectionName, Cached>();
let knownVersion: string | null = null;
let lastVersionCheck = 0;

async function currentVersion(): Promise<string | null> {
  const redis = getRedis();
  if (!redis) return null;
  try {
    return await redis.get(VERSION_KEY);
  } catch {
    return knownVersion;
  }
}

/** Tömmer cachen om en annan instans har sparat sedan senaste kontrollen */
async function syncVersion() {
  const now = Date.now();
  if (now - lastVersionCheck < VERSION_CHECK_MS) return;
  lastVersionCheck = now;
  const version = await currentVersion();
  if (version !== knownVersion) {
    cache.clear();
    knownVersion = version;
  }
}

function getPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj);
}

function setPath(obj: Record<string, unknown>, path: string, value: unknown) {
  const keys = path.split('.');
  let o = obj;
  for (const k of keys.slice(0, -1)) o = (o[k] ??= {}) as Record<string, unknown>;
  o[keys.at(-1)!] = value;
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Aktuellt värde direkt från databasen; sparande och tester får aldrig bygga på en annan instans äldre cache */
async function loadFresh(section: SectionName): Promise<Cached> {
  cache.delete(section);
  return load(section);
}

async function load(section: SectionName): Promise<Cached> {
  await syncVersion();
  const hit = cache.get(section);
  if (hit) return hit;

  const def = sections[section];
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT value, updated_by, updated_at FROM system_settings WHERE name = ?',
    [section]
  );
  let entry: Cached;
  if (rows[0]) {
    const stored = JSON.parse(rows[0].value as string) as Record<string, unknown>;
    for (const path of def.secrets) {
      const enc = getPath(stored, path);
      try {
        setPath(stored, path, typeof enc === 'string' ? decryptSecret(enc) : '');
      } catch (error) {
        console.error(`Settings ${section}.${path}: cannot decrypt (${(error as Error).message})`);
        setPath(stored, path, '');
      }
    }
    const parsed = def.schema.safeParse(stored);
    if (!parsed.success) console.error(`Settings ${section}: stored value invalid, using defaults where needed`);
    entry = {
      value: parsed.success ? parsed.data : def.schema.parse(def.fromEnv()),
      source: 'db',
      updatedAt: rows[0].updated_at ? new Date(rows[0].updated_at as string).toISOString() : null,
      updatedBy: (rows[0].updated_by as string | null) ?? null,
    };
  } else {
    entry = { value: def.schema.parse(def.fromEnv()), source: 'default', updatedAt: null, updatedBy: null };
  }
  cache.set(section, entry);
  return entry;
}

/** Tomma textfält får sitt reservvärde; det sparade värdet förblir tomt */
function withFallbacks<T>(section: SectionName, value: T): T {
  for (const [path, fallback] of Object.entries(fallbacks[section] ?? {})) {
    if (getPath(value as Record<string, unknown>, path) === '') setPath(value as Record<string, unknown>, path, fallback);
  }
  return value;
}

/** Inställningarna med hemligheter i klartext och reservvärden för tomma fält. Endast för serverkod. */
export async function getSettings<S extends SectionName>(section: S): Promise<SectionValue<S>> {
  // Nödutgång: inloggning från env om databasens inställningar låst ute alla
  if (section === 'auth' && env.AUTH_SETTINGS_SOURCE === 'env') {
    return withFallbacks('auth', sections.auth.schema.parse(sections.auth.fromEnv())) as SectionValue<S>;
  }
  return withFallbacks(section, clone((await load(section)).value)) as SectionValue<S>;
}

/** För API/GUI: hemligheter ersatta med '' och en flagga om de är satta */
export async function getRedactedSettings(section: SectionName) {
  const entry = await load(section);
  const value = clone(entry.value) as Record<string, unknown>;
  const secretsSet: Record<string, boolean> = {};
  for (const path of sections[section].secrets) {
    secretsSet[path] = Boolean(getPath(value, path));
    setPath(value, path, '');
  }
  return {
    value,
    secretsSet,
    // Visas som platshållare i tomma fält
    fallbacks: fallbacks[section] ?? {},
    source: entry.source,
    updatedAt: entry.updatedAt,
    updatedBy: entry.updatedBy,
  };
}

/**
 * Osparade värden från formuläret med sparade hemligheter ifyllda där fältet lämnats tomt.
 * För testknappar (t.ex. "Skicka testmejl") innan man sparar.
 */
export async function resolveDraft<S extends SectionName>(section: S, input: unknown): Promise<SectionValue<S>> {
  const def = sections[section];
  const current = (await loadFresh(section)).value as Record<string, unknown>;
  const draft = clone((input ?? {}) as Record<string, unknown>);
  for (const path of def.secrets) {
    if (!getPath(draft, path)) setPath(draft, path, getPath(current, path) ?? '');
  }
  return withFallbacks(section, def.schema.parse(draft)) as SectionValue<S>;
}

export class SettingsValidationError extends Error {
  constructor(readonly issues: { path: string; message: string }[]) {
    super(issues.map((i) => `${i.path}: ${i.message}`).join(', '));
  }
}

/**
 * Sparar ett område. Tom hemlighet behåller den sparade, utom om sökvägen finns i clearSecrets.
 */
export async function saveSettings(
  section: SectionName,
  input: unknown,
  userId: string,
  clearSecrets: string[] = []
): Promise<void> {
  const def = sections[section];
  const current = (await loadFresh(section)).value as Record<string, unknown>;
  const next = clone((input ?? {}) as Record<string, unknown>);
  for (const path of def.secrets) {
    if (!getPath(next, path) && !clearSecrets.includes(path)) setPath(next, path, getPath(current, path) ?? '');
  }

  const parsed = def.saveSchema.safeParse(next);
  if (!parsed.success) {
    throw new SettingsValidationError(parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
  }

  const stored = clone(parsed.data) as Record<string, unknown>;
  for (const path of def.secrets) {
    setPath(stored, path, encryptSecret(String(getPath(stored, path) ?? '')));
  }
  await pool.execute(
    `INSERT INTO system_settings (name, value, updated_by) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE value = VALUES(value), updated_by = VALUES(updated_by)`,
    [section, JSON.stringify(stored), userId]
  );

  cache.delete(section);
  const redis = getRedis();
  if (redis) {
    try {
      knownVersion = String(await redis.incr(VERSION_KEY));
    } catch (error) {
      console.error('Settings: could not bump version in Redis; other instances update within their cache time', error);
    }
  }
}

/** Ändras när någon instans sparat inställningar; för att bygga om t.ex. SAML-klient eller SMTP-transport */
export async function settingsVersion(): Promise<string> {
  await syncVersion();
  return knownVersion ?? 'local';
}
