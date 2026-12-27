import { randomUUID } from 'crypto';
import { SAML, ValidateInResponseTo, type CacheItem, type CacheProvider } from '@node-saml/passport-saml';
import { env } from './env';
import { getKeyStore } from './kv-store';
import { getSettings, settingsVersion } from './settings/store';
import type { AuthSettings } from './settings/schema';

export const SAML_HANDOFF_COOKIE = 'saml_handoff';
const HANDOFF_TTL_MS = 2 * 60 * 1000;
const REQUEST_ID_TTL_MS = 10 * 60 * 1000;

export interface SamlIdentity {
  nameID: string;
  email: string;
  name: string;
  /** Grupper ur SAML-svaret; undefined om IdP:n inte skickar något gruppattribut */
  groups?: string[];
}

// AuthnRequest IDs, seen assertion IDs and login handoffs, shared across app instances
const getStore = () => getKeyStore('saml:');

const cacheProvider: CacheProvider = {
  async saveAsync(key, value): Promise<CacheItem | null> {
    return (await getStore().setIfAbsent(key, value, REQUEST_ID_TTL_MS)) ? { value, createdAt: Date.now() } : null;
  },
  getAsync: (key) => getStore().get(key),
  removeAsync: async (key) => (key ? getStore().take(key) : null),
  consumeAsync: (key) => getStore().take(key),
  saveIfAbsentAsync: (key, value, expiresAtMs) => getStore().setIfAbsent(key, value, expiresAtMs - Date.now()),
};

// Värden kan innehålla PEM med bokstavliga "\n" när de ligger på en rad
const pem = (value?: string) => value?.replace(/\\n/g, '\n');

const acsUrl = () => `${env.NEXTAUTH_URL}/api/auth/saml/acs`;

/** SP:ns entityID: inställt värde, annars metadata-URL:en */
export function spEntityId(saml: AuthSettings['saml']): string {
  return saml.spEntityId || `${env.NEXTAUTH_URL}/api/auth/saml/metadata`;
}

export async function getSamlSettings(): Promise<AuthSettings['saml']> {
  return (await getSettings('auth')).saml;
}

// SAML-klienten byggs om när systeminställningarna ändras
let cached: { version: string; saml: SAML; settings: AuthSettings['saml'] } | null = null;

export async function getSaml(): Promise<{ saml: SAML; settings: AuthSettings['saml'] }> {
  const version = await settingsVersion();
  if (cached?.version !== version) {
    const settings = await getSamlSettings();
    if (!settings.entryPoint || !settings.idpCert) {
      throw new Error('SAML är inte konfigurerat (Systeminställningar > Inloggning)');
    }
    const issuer = spEntityId(settings);
    const saml = new SAML({
      entryPoint: settings.entryPoint,
      idpCert: pem(settings.idpCert)!,
      idpIssuer: settings.idpIssuer || undefined,
      issuer,
      callbackUrl: acsUrl(),
      audience: issuer,
      identifierFormat: 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
      wantAuthnResponseSigned: true,
      wantAssertionsSigned: true,
      validateInResponseTo: ValidateInResponseTo.always,
      requestIdExpirationPeriodMs: REQUEST_ID_TTL_MS,
      rejectReplayedAssertions: true,
      cacheProvider,
      acceptedClockSkewMs: 30_000,
      // Signerade AuthnRequests är valfritt; kräver både nyckel och certifikat
      ...(settings.signingKey && {
        privateKey: pem(settings.signingKey)!,
        publicCert: pem(settings.signingCert),
        signatureAlgorithm: 'sha256' as const,
      }),
    });
    cached = { version, saml, settings };
  }
  return { saml: cached.saml, settings: cached.settings };
}

export async function getSpMetadata(): Promise<string> {
  const { saml, settings } = await getSaml();
  return saml.generateServiceProviderMetadata(null, settings.signingCert ? pem(settings.signingCert)! : null);
}

/** Första attributet i listan (kommaseparerad) som finns i profilen */
function attr(profile: Record<string, unknown>, names: string): string {
  for (const name of names.split(',').map((n) => n.trim()).filter(Boolean)) {
    const value = profile[name];
    const first = Array.isArray(value) ? value[0] : value;
    if (typeof first === 'string' && first.trim()) return first.trim();
  }
  return '';
}

/** Alla värden för gruppattributen; undefined om IdP:n inte skickar något gruppattribut alls */
function attrValues(profile: Record<string, unknown>, names: string): string[] | undefined {
  let found = false;
  const values: string[] = [];
  for (const name of names.split(',').map((n) => n.trim()).filter(Boolean)) {
    const value = profile[name];
    if (value === undefined) continue;
    found = true;
    for (const v of Array.isArray(value) ? value : [value]) if (typeof v === 'string' && v.trim()) values.push(v.trim());
  }
  return found ? values : undefined;
}

/** Identitet ur en validerad SAML-profil enligt attributnamnen i inställningarna */
export function samlIdentity(profile: Record<string, unknown> & { nameID: string }, settings: AuthSettings['saml']): SamlIdentity | null {
  const email = attr(profile, settings.attrEmail) || (profile.nameID.includes('@') ? profile.nameID : '');
  if (!email.includes('@')) return null;
  const name =
    [attr(profile, settings.attrFirstName), attr(profile, settings.attrLastName)].filter(Boolean).join(' ') ||
    attr(profile, settings.attrDisplayName) ||
    email;
  return { nameID: profile.nameID, email, name, groups: attrValues(profile, settings.attrGroups) };
}

/** Stores a validated SAML identity and returns a single-use handoff ID for the next-auth credentials provider. */
export async function createHandoff(identity: SamlIdentity): Promise<string> {
  const id = randomUUID();
  await getStore().setIfAbsent(`handoff:${id}`, JSON.stringify(identity), HANDOFF_TTL_MS);
  return id;
}

export async function consumeHandoff(id: string): Promise<SamlIdentity | null> {
  const value = await getStore().take(`handoff:${id}`);
  return value ? (JSON.parse(value) as SamlIdentity) : null;
}

/** Only allow same-origin relative paths as post-login destinations. */
export function safeCallbackUrl(value: string | null | undefined): string {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : '/';
}
