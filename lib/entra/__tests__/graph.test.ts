/* eslint-disable @typescript-eslint/naming-convention -- OAuth2:s och Graphs fältnamn */
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { GraphError, listUsers } from '../graph';

const creds = { tenantId: 'contoso', clientId: 'app', clientSecret: 'secret' };
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

interface Call {
  url: string;
  auth: string | null;
  body: string | null;
}

/** Ersätter fetch: token-svar och en kö av Graph-sidor */
function mockFetch(pages: { status?: number; body: unknown }[]): Call[] {
  const calls: Call[] = [];
  globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    calls.push({ url, auth: headers.get('authorization'), body: typeof init?.body === 'string' ? init.body : null });
    if (url.startsWith('https://login.microsoftonline.com/')) {
      return Response.json({ access_token: 'tok', expires_in: 3600 });
    }
    const page = pages.shift() ?? { status: 500, body: {} };
    return Response.json(page.body, { status: page.status ?? 200 });
  }) as typeof fetch;
  return calls;
}

void test('token med client credentials och sidor via @odata.nextLink', async () => {
  const calls = mockFetch([
    {
      body: {
        value: [{ id: '1', mail: 'a@x.se' }],
        '@odata.nextLink': 'https://graph.microsoft.com/v1.0/users?$skiptoken=abc',
      },
    },
    { body: { value: [{ id: '2', mail: 'b@x.se' }] } },
  ]);
  const users = await listUsers(creds, ['id', 'mail', 'mobilePhone']);
  assert.deepEqual(users.map((u) => u.id), ['1', '2']);
  assert.equal(calls[0].url, 'https://login.microsoftonline.com/contoso/oauth2/v2.0/token');
  assert.match(calls[0].body ?? '', /grant_type=client_credentials/);
  assert.match(calls[0].body ?? '', /scope=https%3A%2F%2Fgraph\.microsoft\.com%2F\.default/);
  assert.equal(calls[1].url, 'https://graph.microsoft.com/v1.0/users?$select=id,mail,mobilePhone&$top=999');
  assert.equal(calls[1].auth, 'Bearer tok');
  assert.equal(calls[2].url, 'https://graph.microsoft.com/v1.0/users?$skiptoken=abc');
});

void test('nextLink till en annan värd följs inte (token skickas bara till Graph)', async () => {
  const calls = mockFetch([{ body: { value: [{ id: '1' }], '@odata.nextLink': 'https://evil.example.org/users' } }]);
  const users = await listUsers(creds, ['id']);
  assert.equal(users.length, 1);
  assert.ok(calls.every((c) => !c.url.includes('evil')));
});

void test('403 ger tips om User.Read.All; saknad appregistrering ger tydligt fel', async () => {
  mockFetch([{ status: 403, body: { error: { code: 'Authorization_RequestDenied', message: 'Insufficient privileges' } } }]);
  await assert.rejects(listUsers(creds, ['id']), (e: Error) => e instanceof GraphError && /User\.Read\.All/.test(e.message));
  await assert.rejects(listUsers({ tenantId: '', clientId: '', clientSecret: '' }, ['id']), /under Inloggning/);
});
