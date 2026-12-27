/* eslint-disable @typescript-eslint/naming-convention -- HTTP-headers och Skatteverkets/OAuth2:s fältnamn */
import { createHash, randomUUID } from 'crypto';
import { request as httpRequest } from 'http';
import { request as httpsRequest } from 'https';
import type { NavetSettings } from '@/lib/settings/schema';
import { NAVET_URLS } from './urls';
import type { HamtaResponse } from './map';

/**
 * Klient för Skatteverkets "Folkbokföringsuppgifter för offentliga aktörer" (REST v3).
 * OAuth2 client credentials mot sysorg-tjänsten med organisationscertifikatet, sedan /hamta med
 * Bearer-token och API-gatewayens nycklar. Se openapispec-folkbokforingsuppgifter-offentliga-aktorer-v3.
 */

const SCOPE = 'fbfuppgoffakt';
const HAMTA_PATH = '/folkbokforing/folkbokforingsuppgifter-for-offentliga-aktorer/v3/hamta';
const TIMEOUT_MS = 15_000;


export class NavetError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message);
  }
}

const tokenUrl = (s: NavetSettings) => s.tokenUrl || NAVET_URLS[s.environment].token;
const apiBase = (s: NavetSettings) => (s.apiBaseUrl || NAVET_URLS[s.environment].api).replace(/\/$/, '');
const pem = (value: string) => value.replace(/\\n/g, '\n');

interface HttpResult {
  status: number;
  body: string;
}

/** HTTPS-anrop med organisationscertifikatet som klientcertifikat */
function send(
  url: string,
  s: NavetSettings,
  init: { method: 'POST'; headers: Record<string, string>; body: string }
): Promise<HttpResult> {
  // http bara mot en lokal ersättare i testmiljön (inställningarna kräver https i produktion)
  const request = url.startsWith('http://') ? httpRequest : httpsRequest;
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        method: init.method,
        headers: { ...init.headers, 'Content-Length': Buffer.byteLength(init.body) },
        timeout: TIMEOUT_MS,
        ...(s.certificate && {
          cert: pem(s.certificate),
          key: pem(s.privateKey),
          ...(s.privateKeyPassphrase && { passphrase: s.privateKeyPassphrase }),
        }),
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => (body += chunk));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
      }
    );
    req.on('timeout', () => req.destroy(new NavetError('Skatteverket svarade inte i tid')));
    req.on('error', reject);
    req.end(init.body);
  });
}

// Token per inställningsuppsättning och instans; återanvänds hela giltighetstiden enligt Skatteverket
const tokens = new Map<string, { token: string; expiresAt: number }>();
const tokenKey = (s: NavetSettings) =>
  createHash('sha256').update([tokenUrl(s), s.oauthClientId, s.oauthClientSecret, s.certificate].join('\n')).digest('hex');

async function getToken(s: NavetSettings): Promise<string> {
  const key = tokenKey(s);
  const cached = tokens.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.token;

  const form = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: s.oauthClientId,
    client_secret: s.oauthClientSecret,
    scope: SCOPE,
  });
  const res = await send(tokenUrl(s), s, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', Accept: 'application/json' },
    body: form.toString(),
  });
  if (res.status !== 200) {
    throw new NavetError(`Token-tjänsten svarade ${res.status}: ${res.body.slice(0, 200)}`, res.status);
  }
  const data = JSON.parse(res.body) as { access_token?: string; expires_in?: number; scope?: string };
  if (!data.access_token) throw new NavetError('Token-tjänsten svarade utan access_token');
  if (data.scope && !data.scope.split(' ').includes(SCOPE)) {
    throw new NavetError(`Klienten saknar behörigheten ${SCOPE} (fick "${data.scope}")`);
  }
  // En minut före utgång hämtas ny
  tokens.set(key, { token: data.access_token, expiresAt: Date.now() + ((data.expires_in ?? 3600) - 60) * 1000 });
  return data.access_token;
}

/** Hämtar token; för "Testa anslutning" */
export async function testNavetToken(s: NavetSettings): Promise<void> {
  tokens.delete(tokenKey(s));
  await getToken(s);
}

/** Folkbokföringsuppgifter för ett personnummer (12 siffror) */
export async function hamta(
  s: NavetSettings,
  personalNumber: string
): Promise<{ response: HamtaResponse; correlationId: string }> {
  const correlationId = randomUUID();
  const body = JSON.stringify({
    bestallning: { organisationsnummer: s.organisationsnummer, bestallningsidentitet: s.bestallningsidentitet },
    sokvillkor: [{ identitetsbeteckning: personalNumber }],
  });

  const call = async () =>
    send(`${apiBase(s)}${HAMTA_PATH}`, s, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${await getToken(s)}`,
        client_id: s.apiClientId,
        client_secret: s.apiClientSecret,
        skv_client_correlation_id: correlationId,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body,
    });

  let res = await call();
  if (res.status === 401) {
    // Token kan ha återkallats: en ny chans med ny token
    tokens.delete(tokenKey(s));
    res = await call();
  }
  if (res.status !== 200) {
    let detail = res.body.slice(0, 200);
    try {
      const fel = (JSON.parse(res.body) as HamtaResponse).fel?.[0];
      if (fel) detail = fel.orsakskodsbeskrivning;
    } catch {
      // Inte JSON: visa råtexten
    }
    throw new NavetError(`Skatteverket svarade ${res.status}: ${detail}`, res.status);
  }
  return { response: JSON.parse(res.body) as HamtaResponse, correlationId };
}
