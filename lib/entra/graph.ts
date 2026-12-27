/* eslint-disable @typescript-eslint/naming-convention -- OAuth2:s och Graphs fältnamn */
import type { GraphUser } from './map';

/**
 * Microsoft Graph med Entra-inloggningens appregistrering (Systeminställningar > Inloggning).
 * Appen behöver programbehörigheten User.Read.All med administratörsmedgivande.
 */

const GRAPH = 'https://graph.microsoft.com';
const MAX_PAGES = 500;
const TIMEOUT_MS = 30_000;

export class GraphError extends Error {}

export interface GraphCredentials {
  tenantId: string;
  clientId: string;
  clientSecret: string;
}

async function call(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    throw new GraphError(`Kunde inte nå ${new URL(url).host}: ${(error as Error).message}`);
  }
}

async function token(c: GraphCredentials): Promise<string> {
  const res = await call(`https://login.microsoftonline.com/${encodeURIComponent(c.tenantId)}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: c.clientId,
      client_secret: c.clientSecret,
      scope: `${GRAPH}/.default`,
    }).toString(),
  });
  const data = (await res.json().catch(() => ({}))) as { access_token?: string; error_description?: string };
  if (!res.ok || !data.access_token) {
    throw new GraphError(`Token från Entra misslyckades: ${data.error_description?.split('\n')[0] ?? res.status}`);
  }
  return data.access_token;
}

/** Alla användare med de valda fälten, sida för sida */
export async function listUsers(c: GraphCredentials, select: string[]): Promise<GraphUser[]> {
  if (!c.tenantId || !c.clientId || !c.clientSecret) {
    throw new GraphError('Ange Entra-appregistreringen (tenant, klient-id och hemlighet) under Inloggning');
  }
  const auth = { Authorization: `Bearer ${await token(c)}` };
  const users: GraphUser[] = [];
  let url: string | null = `${GRAPH}/v1.0/users?$select=${select.map(encodeURIComponent).join(',')}&$top=999`;

  for (let page = 0; url; page++) {
    if (page >= MAX_PAGES) throw new GraphError(`Fler än ${MAX_PAGES} sidor från Graph`);
    const res = await call(url, { headers: auth });
    const data = (await res.json().catch(() => ({}))) as {
      value?: GraphUser[];
      '@odata.nextLink'?: string;
      error?: { code?: string; message?: string };
    };
    if (!res.ok) {
      const hint = res.status === 403 ? ' (appen saknar programbehörigheten User.Read.All med administratörsmedgivande)' : '';
      throw new GraphError(`Graph svarade ${res.status}: ${data.error?.message ?? ''}${hint}`);
    }
    users.push(...(data.value ?? []));
    const next = data['@odata.nextLink'];
    // Token skickas bara till Graph
    url = next?.startsWith(`${GRAPH}/`) ? next : null;
  }
  return users;
}
