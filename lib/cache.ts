// eslint-disable-next-line @typescript-eslint/naming-convention
import IORedis, { type Redis } from 'ioredis';

const CACHE_TTL_SECONDS = 300; // 5 minutes for reference data

let _redis: Redis | null = null;

export function getRedis(): Redis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (!_redis) {
    _redis = new IORedis(url, {
      maxRetriesPerRequest: 1,
      enableReadyCheck: false,
      lazyConnect: true,
    });
    _redis.on('error', (err: Error) => {
      // Log without crashing — cache unavailability is non-fatal
      console.error('[cache] Redis error:', err.message);
    });
  }
  return _redis;
}

export async function getCached<T>(key: string): Promise<T | null> {
  const redis = getRedis();
  if (!redis) return null;
  try {
    const value = await redis.get(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}

export async function setCached(key: string, value: unknown, ttl = CACHE_TTL_SECONDS): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  try {
    await redis.set(key, JSON.stringify(value), 'EX', ttl);
  } catch {
    // Silently fail — DB will be used instead
  }
}

/** Fetch from cache; populate via fetcher on miss. Falls back to fetcher if Redis is unavailable. */
export async function withCache<T>(key: string, fetcher: () => Promise<T>, ttl = CACHE_TTL_SECONDS): Promise<T> {
  const cached = await getCached<T>(key);
  if (cached !== null) return cached;
  const value = await fetcher();
  await setCached(key, value, ttl);
  return value;
}

/** Invalidate keys matching a glob pattern (e.g. "ref:positions"). */
export async function invalidateCache(...keys: string[]): Promise<void> {
  const redis = getRedis();
  if (!redis || keys.length === 0) return;
  try {
    await redis.del(...keys);
  } catch {
    // Non-fatal
  }
}

/** Invalidate all keys matching a glob pattern (use sparingly — KEYS is O(n)). */
export async function invalidateCachePattern(pattern: string): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  try {
    const matched = await redis.keys(pattern);
    if (matched.length > 0) await redis.del(...matched);
  } catch {
    // Non-fatal
  }
}

/**
 * Redis sliding-window rate limiter. Returns true if the request is allowed.
 * Falls back to allowing the request if Redis is unavailable.
 */
export async function checkRateLimit(
  identifier: string,
  maxRequests = 300,
  windowMs = 60_000
): Promise<boolean> {
  const redis = getRedis();
  if (!redis) {
    return inMemoryFallbackRateLimit(identifier, maxRequests, windowMs);
  }
  const key = `ratelimit:${identifier}`;
  const windowSec = Math.ceil(windowMs / 1000);
  try {
    const count = await redis.incr(key);
    if (count === 1) {
      // First request in window — set expiry
      await redis.expire(key, windowSec);
    }
    return count <= maxRequests;
  } catch {
    return true; // Fail open on Redis error
  }
}

// In-memory fallback for when Redis is unavailable
const _fallbackMap = new Map<string, { count: number; resetAt: number }>();

function inMemoryFallbackRateLimit(identifier: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const record = _fallbackMap.get(identifier);
  if (!record || now > record.resetAt) {
    _fallbackMap.set(identifier, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (record.count >= max) return false;
  record.count++;
  return true;
}

export const CACHE_KEYS = {
  positions: 'ref:positions',
  employmentTypes: 'ref:employment-types',
  regulations: 'ref:regulations',
  collectiveAgreements: 'ref:collective-agreements',
  salaryTypes: 'ref:salary-types',
  fulltimeStandards: 'ref:fulltime-standards',
  leaveSalaryOptions: 'ref:leave-salary-options',
  temporaryEmploymentTypes: 'ref:temporary-employment-types',
  workTimeTypes: 'ref:work-time-types',
  recruitmentChannels: 'ref:recruitment-channels',
  salaryChangeReasons: 'ref:salary-change-reasons',
  salarySupplementNotes: 'ref:salary-supplement-notes',
  registerExtractTypes: 'ref:register-extract-types',
  employmentSubtypes: (code?: string | null) =>
    code ? `ref:employment-subtypes:${code}` : 'ref:employment-subtypes:all',
  responsibilityCodes: (userId: string) => `ref:responsibility-codes:${userId}`,
  unitCode: (code: string) => `ref:unit:${code}`,
  allReference: (userId: string) => `ref:all:${userId}`,
};
