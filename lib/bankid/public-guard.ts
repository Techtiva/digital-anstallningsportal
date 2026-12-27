import { createHash } from 'crypto';
import { tooManyRequests } from '@/lib/api-auth';
import { checkRateLimit } from '@/lib/cache';
import { endUserIp } from './signing';

/**
 * Rate limit för de publika signeringsroutes (ingen inloggning; länken är behörigheten).
 * Pollningen sker varje sekund, så gränsen ligger en bit över det.
 */
export async function publicSigningRateLimit(headers: Headers, token: string): Promise<Response | null> {
  const tokenKey = createHash('sha256').update(token).digest('hex').slice(0, 16);
  const allowed = await checkRateLimit(`public-sign:${endUserIp(headers)}:${tokenKey}`, 120, 60_000);
  return allowed ? null : tooManyRequests();
}
