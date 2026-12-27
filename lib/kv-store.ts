import { getRedis } from './cache';
import type { Redis } from 'ioredis';

/**
 * Short-lived shared state (SAML request IDs, login handoffs, BankID orders). Uses Redis when
 * REDIS_URL is set, so any app instance can finish a flow that another instance started.
 * Redis errors are not swallowed: the flow then fails instead of skipping its checks.
 */
export interface KeyStore {
  /** Saves value unless key exists; returns false if it did. */
  setIfAbsent(key: string, value: string, ttlMs: number): Promise<boolean>;
  /** Saves value, replacing any existing one. */
  set(key: string, value: string, ttlMs: number): Promise<void>;
  get(key: string): Promise<string | null>;
  /** Removes key and returns its value, atomically. */
  take(key: string): Promise<string | null>;
}

function redisStore(redis: Redis, prefix: string): KeyStore {
  return {
    async setIfAbsent(key, value, ttlMs) {
      return (await redis.set(prefix + key, value, 'PX', Math.max(1, ttlMs), 'NX')) === 'OK';
    },
    async set(key, value, ttlMs) {
      await redis.set(prefix + key, value, 'PX', Math.max(1, ttlMs));
    },
    get: (key) => redis.get(prefix + key),
    take: (key) => redis.getdel(prefix + key),
  };
}

/** Fallback for a single instance without Redis (local dev). Kept on globalThis so all route bundles share it. */
function memoryStore(prefix: string): KeyStore {
  const globalStore = globalThis as { kvStore?: Map<string, { value: string; expiresAt: number }> };
  const map = (globalStore.kvStore ??= new Map());
  const prune = () => {
    const now = Date.now();
    for (const [key, entry] of map) {
      if (entry.expiresAt <= now) map.delete(key);
    }
  };
  return {
    async setIfAbsent(key, value, ttlMs) {
      prune();
      if (map.has(prefix + key)) return false;
      map.set(prefix + key, { value, expiresAt: Date.now() + ttlMs });
      return true;
    },
    async set(key, value, ttlMs) {
      map.set(prefix + key, { value, expiresAt: Date.now() + ttlMs });
    },
    async get(key) {
      prune();
      return map.get(prefix + key)?.value ?? null;
    },
    async take(key) {
      prune();
      const entry = map.get(prefix + key);
      map.delete(prefix + key);
      return entry?.value ?? null;
    },
  };
}

const stores = new Map<string, KeyStore>();

/** Store whose keys are namespaced with `prefix` (e.g. 'saml:'). */
export function getKeyStore(prefix: string): KeyStore {
  let store = stores.get(prefix);
  if (!store) {
    const redis = getRedis();
    store = redis ? redisStore(redis, prefix) : memoryStore(prefix);
    stores.set(prefix, store);
  }
  return store;
}
