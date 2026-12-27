import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { env } from '@/lib/env';

/**
 * Kryptering av hemligheter i systeminställningarna (AES-256-GCM). Nyckeln härleds från
 * SETTINGS_ENCRYPTION_KEY, som bara finns i miljön och aldrig i databasen.
 */

const PREFIX = 'enc:v1:';

export class SettingsKeyMissingError extends Error {
  constructor() {
    super('SETTINGS_ENCRYPTION_KEY saknas; hemligheter kan inte sparas eller läsas');
  }
}

function key(): Buffer {
  if (!env.SETTINGS_ENCRYPTION_KEY) throw new SettingsKeyMissingError();
  return createHash('sha256').update(`employmentprocess-settings:${env.SETTINGS_ENCRYPTION_KEY}`).digest();
}

export function canEncrypt(): boolean {
  return Boolean(env.SETTINGS_ENCRYPTION_KEY);
}

export function encryptSecret(plain: string): string {
  if (!plain) return '';
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), ct]).toString('base64');
}

export function decryptSecret(stored: string): string {
  if (!stored) return '';
  if (!stored.startsWith(PREFIX)) throw new Error('Okänt format på krypterad hemlighet');
  const raw = Buffer.from(stored.slice(PREFIX.length), 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
}
