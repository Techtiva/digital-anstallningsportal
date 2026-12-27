import { Client, type Entry } from 'ldapts';
import type { DirectorySettings } from '@/lib/settings/schema';
import { normalizePhone } from '../entra/map';
import { parsePersonnummer } from '../personnummer';
import { parseLdapCodes, type CodeEntry } from '../responsibility/plan';

/**
 * Läser användare och grupper ur LDAP/Active Directory enligt Systeminställningar > Användarkatalog.
 */

type LdapSettings = DirectorySettings['ldap'];

export interface DirectoryUser {
  /** Stabilt id (entryUUID/objectGUID); faller tillbaka på DN om attributet saknas */
  externalId: string;
  dn: string;
  username: string;
  email: string;
  name: string;
  /**
   * Personnummer (12 siffror) om attributet är inställt; null om det saknas eller är ogiltigt.
   * undefined: attributet är inte inställt och kontots personnummer lämnas orört.
   */
  personalNumber?: string | null;
  /** Telefonnummer om telefonnummer synkas från LDAP (null om attributet saknas); annars undefined */
  phone?: string | null;
  /** Ansvarskoder från attributet, om ansvarskoder synkas från LDAP; annars undefined */
  responsibilityCodes?: CodeEntry[];
  /** Gruppernas DN och CN */
  groups: string[];
}

const PAGE_SIZE = 500;
const TIMEOUT_MS = 15_000;

function client(s: LdapSettings): Client {
  const tlsOptions = {
    rejectUnauthorized: !s.insecureSkipVerify,
    ...(s.caCert && { ca: [s.caCert.replace(/\\n/g, '\n')] }),
  };
  return new Client({
    url: s.url,
    timeout: TIMEOUT_MS,
    connectTimeout: TIMEOUT_MS,
    ...(s.url.startsWith('ldaps://') && { tlsOptions }),
  });
}

/** Ansluter, kör StartTLS vid behov, binder och kör work; stänger alltid anslutningen */
export async function withLdap<T>(s: LdapSettings, work: (c: Client) => Promise<T>): Promise<T> {
  const c = client(s);
  try {
    if (s.startTls && s.url.startsWith('ldap://')) {
      await c.startTLS({ rejectUnauthorized: !s.insecureSkipVerify, ...(s.caCert && { ca: [s.caCert.replace(/\\n/g, '\n')] }) });
    }
    if (s.bindDn) await c.bind(s.bindDn, s.bindPassword);
    return await work(c);
  } finally {
    await c.unbind().catch(() => undefined);
  }
}

const list = (value: string) => value.split(',').map((v) => v.trim()).filter(Boolean);

function values(entry: Entry, attr: string): string[] {
  const v = entry[attr];
  if (v === undefined) return [];
  return (Array.isArray(v) ? v : [v]).map((x) => (Buffer.isBuffer(x) ? bufferId(x) : String(x)));
}

function first(entry: Entry, attrs: string): string {
  for (const a of list(attrs)) {
    const v = values(entry, a)[0];
    if (v?.trim()) return v.trim();
  }
  return '';
}

/** objectGUID (16 byte, AD) som GUID-sträng; övriga binära värden som hex */
function bufferId(b: Buffer): string {
  if (b.length !== 16) return b.toString('hex');
  const h = b.toString('hex');
  // AD lagrar de tre första fälten little-endian
  const le = (s: string) => s.match(/../g)!.reverse().join('');
  return `${le(h.slice(0, 8))}-${le(h.slice(8, 12))}-${le(h.slice(12, 16))}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const cnOf = (dn: string) => /^cn=([^,]+)/i.exec(dn)?.[1]?.trim();
const norm = (dn: string) => dn.replace(/\s*,\s*/g, ',').toLowerCase();

/** Alla grupper under groupBaseDn som karta: medlemmens DN (normaliserat) -> [grupp-DN, grupp-CN] */
async function groupIndex(c: Client, s: LdapSettings): Promise<Map<string, string[]>> {
  const index = new Map<string, string[]>();
  if (!s.groupBaseDn) return index;
  const { searchEntries } = await c.search(s.groupBaseDn, {
    scope: 'sub',
    filter: s.groupFilter,
    attributes: ['cn', 'member', 'uniqueMember'],
    paged: { pageSize: PAGE_SIZE },
  });
  for (const g of searchEntries) {
    const names = [g.dn, ...(values(g, 'cn')[0] ? [values(g, 'cn')[0]] : [])];
    for (const member of [...values(g, 'member'), ...values(g, 'uniqueMember')]) {
      const key = norm(member);
      index.set(key, [...(index.get(key) ?? []), ...names]);
    }
  }
  return index;
}

/** Direkta medlemmar (DN) i grupperna som anger vilka användare som ska synkas (läge "groups") */
async function membersOf(c: Client, groupDns: string[]): Promise<Set<string>> {
  const members = new Set<string>();
  for (const dn of groupDns) {
    const { searchEntries } = await c.search(dn, { scope: 'base', attributes: ['member', 'uniqueMember'] });
    for (const g of searchEntries) for (const m of [...values(g, 'member'), ...values(g, 'uniqueMember')]) members.add(norm(m));
  }
  return members;
}

/** Användarna som synken omfattar, med grupper. Användare utan e-post hoppas över. */
export async function readDirectory(
  s: LdapSettings,
  codes?: { attribute: string; separator: string },
  /** Kommaseparerade attribut för telefonnummer; första som finns används */
  phoneAttributes?: string
): Promise<{ users: DirectoryUser[]; skipped: number }> {
  return withLdap(s, async (c) => {
    const groups = await groupIndex(c, s);
    const bases = s.sync.mode === 'ous' && s.sync.userOUs.length > 0 ? s.sync.userOUs : [s.baseDn];
    const allowed = s.sync.mode === 'groups' ? await membersOf(c, s.sync.userGroups) : null;
    const attributes = [
      s.guidAttr,
      s.usernameAttr,
      s.emailAttr,
      ...list(s.nameAttr),
      ...(s.memberOfAttr ? [s.memberOfAttr] : []),
      ...(s.personalNumberAttr ? [s.personalNumberAttr] : []),
      ...(codes ? [codes.attribute] : []),
      ...(phoneAttributes ? list(phoneAttributes) : []),
    ];

    const users = new Map<string, DirectoryUser>();
    let skipped = 0;
    for (const base of bases) {
      const { searchEntries } = await c.search(base, {
        scope: 'sub',
        filter: s.userFilter,
        attributes,
        explicitBufferAttributes: [s.guidAttr],
        paged: { pageSize: PAGE_SIZE },
      });
      for (const e of searchEntries) {
        if (allowed && !allowed.has(norm(e.dn))) continue;
        const email = first(e, s.emailAttr).toLowerCase();
        if (!email.includes('@')) {
          skipped++;
          continue;
        }
        const memberOf = s.memberOfAttr ? values(e, s.memberOfAttr) : [];
        const groupNames = [...memberOf, ...memberOf.map(cnOf).filter((x): x is string => Boolean(x)), ...(groups.get(norm(e.dn)) ?? [])];
        users.set(norm(e.dn), {
          externalId: first(e, s.guidAttr) || e.dn,
          dn: e.dn,
          username: first(e, s.usernameAttr),
          email,
          name: first(e, s.nameAttr) || email,
          ...(s.personalNumberAttr && { personalNumber: parsePersonnummer(first(e, s.personalNumberAttr)) }),
          ...(codes && { responsibilityCodes: parseLdapCodes(values(e, codes.attribute), codes.separator) }),
          ...(phoneAttributes && { phone: normalizePhone(first(e, phoneAttributes)) }),
          groups: [...new Set(groupNames)],
        });
      }
    }
    return { users: [...users.values()], skipped };
  });
}

/** För "Testa anslutning": binder och räknar användare och grupper */
export async function testConnection(s: LdapSettings): Promise<{ users: number; withEmail: number; groups: number }> {
  const { users, skipped } = await readDirectory(s);
  const groupNames = new Set(users.flatMap((u) => u.groups.filter((g) => g.includes('='))));
  return { users: users.length + skipped, withEmail: users.length, groups: groupNames.size };
}
