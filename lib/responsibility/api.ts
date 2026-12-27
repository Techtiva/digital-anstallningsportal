/* eslint-disable @typescript-eslint/naming-convention -- HTTP-headers och OAuth2:s fältnamn */
import { request } from 'https';
import type { ResponsibilityCodeSettings } from '@/lib/settings/schema';
import { apiPageSchema, type ApiPage } from './plan';

/**
 * Hämtar alla chefers ansvarskoder från organisationens API enligt public/openapi/ansvarskoder-v1.yaml:
 * GET på den inställda adressen, med API-nyckel eller OAuth2 client credentials, sida för sida via next.
 */

type ApiSettings = ResponsibilityCodeSettings['api'];

const TIMEOUT_MS = 30_000;
const MAX_PAGES = 500;
const MAX_BYTES = 50 * 1024 * 1024;

export class CodeApiError extends Error {}

function send(
  url: string,
  s: ApiSettings,
  init: { method: 'GET' | 'POST'; headers: Record<string, string>; body?: string }
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        method: init.method,
        headers: { ...init.headers, ...(init.body && { 'Content-Length': Buffer.byteLength(init.body) }) },
        timeout: TIMEOUT_MS,
        ...(s.caCert && { ca: [s.caCert.replace(/\\n/g, '\n')] }),
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          body += chunk;
          if (body.length > MAX_BYTES) req.destroy(new CodeApiError('Svaret är för stort'));
        });
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
      }
    );
    req.on('timeout', () => req.destroy(new CodeApiError('API:t svarade inte i tid')));
    req.on('error', reject);
    req.end(init.body);
  });
}

async function oauthToken(s: ApiSettings): Promise<string> {
  const form = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: s.clientId,
    client_secret: s.clientSecret,
    ...(s.scope && { scope: s.scope }),
  });
  const res = await send(s.tokenUrl, s, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: form.toString(),
  });
  if (res.status !== 200) throw new CodeApiError(`Token-tjänsten svarade ${res.status}: ${res.body.slice(0, 200)}`);
  const token = (JSON.parse(res.body) as { access_token?: string }).access_token;
  if (!token) throw new CodeApiError('Token-tjänsten svarade utan access_token');
  return token;
}

/** Alla sidor från API:t. Nästa sida måste ligga på samma värd, så att nyckeln aldrig skickas vidare. */
export async function fetchAllPages(s: ApiSettings): Promise<ApiPage[]> {
  const authHeader: Record<string, string> =
    s.auth === 'oauth2' ? { Authorization: `Bearer ${await oauthToken(s)}` } : { [s.apiKeyHeader]: s.apiKey };
  const origin = new URL(s.url).origin;
  const pages: ApiPage[] = [];
  let url: string | null = s.url;

  while (url) {
    if (pages.length >= MAX_PAGES) throw new CodeApiError(`Fler än ${MAX_PAGES} sidor; kontrollera next i svaret`);
    const res = await send(url, s, { method: 'GET', headers: { ...authHeader, Accept: 'application/json' } });
    if (res.status !== 200) throw new CodeApiError(`API:t svarade ${res.status}: ${res.body.slice(0, 200)}`);

    let json: unknown;
    try {
      json = JSON.parse(res.body);
    } catch {
      throw new CodeApiError('Svaret är inte JSON');
    }
    const parsed = apiPageSchema.safeParse(json);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new CodeApiError(`Svaret följer inte specifikationen: ${issue?.path.join('.')}: ${issue?.message}`);
    }
    pages.push(parsed.data);

    url = parsed.data.next ? new URL(parsed.data.next, url).toString() : null;
    if (url && new URL(url).origin !== origin) throw new CodeApiError('next pekar på en annan värd än API:t');
  }
  return pages;
}
