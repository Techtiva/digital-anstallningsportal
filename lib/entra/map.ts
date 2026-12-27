import { parseLdapCodes, type CodeEntry } from '../responsibility/plan';

/**
 * Tolkning av användare från Microsoft Graph (/users) för Entra-synken av telefonnummer och
 * ansvarskoder. Ren modul (inga anrop), så att den kan enhetstestas.
 */

export interface GraphUser {
  id: string;
  mail?: string | null;
  userPrincipalName?: string | null;
  otherMails?: string[] | null;
  businessPhones?: string[] | null;
  mobilePhone?: string | null;
  [key: string]: unknown;
}

export interface Account {
  id: string;
  email: string;
  /** Entra-objekt-id (sparas vid inloggning med Entra) */
  azureId: string | null;
}

export interface CodeAttribute {
  attribute: string;
  listSeparator: string;
  separator: string;
}

const PHONE_MAX = 50;

/** Telefonnummer som det lagras: utan extra blanksteg, högst 50 tecken; tomt blir null */
export function normalizePhone(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const phone = value.replace(/\s+/g, ' ').trim();
  return phone ? phone.slice(0, PHONE_MAX) : null;
}

/** Fälten som ska hämtas ($select): alltid id och e-post, plus attributens översta nivå */
export function selectFields(opts: { phone?: 'businessPhones' | 'mobilePhone'; codes?: string }): string[] {
  const fields = new Set(['id', 'mail', 'userPrincipalName', 'otherMails']);
  if (opts.phone) fields.add(opts.phone);
  if (opts.codes) fields.add(opts.codes.split('.')[0]);
  return [...fields];
}

/** Värdet på en sökväg med punkter, t.ex. onPremisesExtensionAttributes.extensionAttribute1 */
export function valueAt(user: GraphUser, path: string): unknown {
  return path.split('.').reduce<unknown>(
    (obj, key) => (obj && typeof obj === 'object' ? (obj as Record<string, unknown>)[key] : undefined),
    user
  );
}

export function phoneFrom(user: GraphUser, attribute: 'businessPhones' | 'mobilePhone'): string | null {
  return attribute === 'businessPhones' ? normalizePhone(user.businessPhones?.[0]) : normalizePhone(user.mobilePhone);
}

/** Koderna i attributet: en lista, eller en sträng med flera koder åtskilda av listSeparator */
export function codesFrom(user: GraphUser, attr: CodeAttribute): CodeEntry[] {
  const value = valueAt(user, attr.attribute);
  let values: string[] = [];
  if (Array.isArray(value)) values = value.filter((v): v is string => typeof v === 'string');
  else if (typeof value === 'string') values = attr.listSeparator ? value.split(attr.listSeparator) : [value];
  return parseLdapCodes(values, attr.separator);
}

/**
 * Kontot för varje Graph-användare: först på Entra-objekt-id (konton som loggat in med Entra),
 * annars på e-post (mail, userPrincipalName eller otherMails). Ett konto matchas högst en gång.
 */
export function matchAccounts(users: GraphUser[], accounts: Account[]): Map<string, GraphUser> {
  const byAzureId = new Map(accounts.filter((a) => a.azureId).map((a) => [a.azureId!, a]));
  const byEmail = new Map(accounts.map((a) => [a.email.toLowerCase(), a]));
  const matched = new Map<string, GraphUser>();
  for (const user of users) {
    const emails = [user.mail, user.userPrincipalName, ...(user.otherMails ?? [])]
      .filter((e): e is string => typeof e === 'string' && e.includes('@'))
      .map((e) => e.toLowerCase());
    const account = byAzureId.get(user.id) ?? emails.map((e) => byEmail.get(e)).find(Boolean);
    if (account && !matched.has(account.id)) matched.set(account.id, user);
  }
  return matched;
}
