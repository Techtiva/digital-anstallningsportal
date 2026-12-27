import { z } from 'zod';
import { parsePersonnummer } from '../personnummer';

/**
 * Synk av chefers ansvarskoder: tolkning av källorna och planen mot databasen. Ren modul (inga
 * anrop), så att den kan enhetstestas.
 */

export interface CodeEntry {
  code: string;
  name: string;
  description: string | null;
}

/** En rad i responsibility_codes */
export interface ExistingCode {
  id: number;
  userId: string;
  code: string;
  name: string;
  description: string | null;
  active: boolean;
  source: string;
}

export interface CodePlan {
  insert: { userId: string; entry: CodeEntry }[];
  /** Ändrat namn/beskrivning, återaktiverad eller tagen över från en annan källa */
  update: { id: number; entry: CodeEntry }[];
  deactivate: { id: number }[];
}

const CODE_MAX = 20;
const NAME_MAX = 255;

/**
 * LDAP-attributets värden: "4000" eller "4000;IT-avdelningen". Tomma och för långa koder hoppas över;
 * samma kod två gånger räknas en gång.
 */
export function parseLdapCodes(values: string[], separator: string): CodeEntry[] {
  const byCode = new Map<string, CodeEntry>();
  for (const raw of values) {
    const i = separator ? raw.indexOf(separator) : -1;
    const code = (i >= 0 ? raw.slice(0, i) : raw).trim();
    const name = (i >= 0 ? raw.slice(i + separator.length) : '').trim();
    if (!code || code.length > CODE_MAX || byCode.has(code)) continue;
    byCode.set(code, { code, name: (name || code).slice(0, NAME_MAX), description: name || null });
  }
  return [...byCode.values()];
}

/** API-svaret enligt public/openapi/ansvarskoder-v1.yaml */
export const apiPageSchema = z.object({
  managers: z.array(
    z.object({
      personalNumber: z.string(),
      responsibilityCodes: z.array(
        z.object({
          code: z.string().trim().min(1).max(CODE_MAX),
          name: z.string().trim().min(1).max(NAME_MAX),
          description: z.string().trim().max(1000).nullish(),
        })
      ),
    })
  ),
  next: z.string().nullish(),
});
export type ApiPage = z.infer<typeof apiPageSchema>;

export interface ApiManagers {
  /** Personnummer (12 siffror) -> koder; en chef som förekommer flera gånger slås ihop */
  byPersonalNumber: Map<string, CodeEntry[]>;
  invalidPersonalNumbers: number;
}

export function collectApiManagers(pages: ApiPage[]): ApiManagers {
  const byPersonalNumber = new Map<string, CodeEntry[]>();
  let invalidPersonalNumbers = 0;
  for (const manager of pages.flatMap((p) => p.managers)) {
    const pnr = parsePersonnummer(manager.personalNumber);
    if (!pnr) {
      invalidPersonalNumbers++;
      continue;
    }
    const codes = byPersonalNumber.get(pnr) ?? [];
    for (const c of manager.responsibilityCodes) {
      if (codes.some((x) => x.code === c.code)) continue;
      codes.push({ code: c.code, name: c.name, description: c.description ?? c.name });
    }
    byPersonalNumber.set(pnr, codes);
  }
  return { byPersonalNumber, invalidPersonalNumbers };
}

/**
 * Planen mot databasen. desired är hela källans bild: användar-id -> koder. Synkade koder (källa
 * ldap/api) som inte längre finns i källan inaktiveras, även för chefer som inte finns kvar i
 * källan. Koder inlagda för hand (manual) lämnas orörda, men tas över om källan har samma kod.
 */
export type CodeSource = 'ldap' | 'api' | 'entra';

export function planCodes(existing: ExistingCode[], desired: Map<string, CodeEntry[]>, source: CodeSource): CodePlan {
  const plan: CodePlan = { insert: [], update: [], deactivate: [] };
  const key = (userId: string, code: string) => `${userId}\u0000${code}`;
  const existingByKey = new Map(existing.map((e) => [key(e.userId, e.code), e]));
  const wanted = new Set<string>();

  for (const [userId, entries] of desired) {
    for (const entry of entries) {
      const k = key(userId, entry.code);
      wanted.add(k);
      const row = existingByKey.get(k);
      if (!row) {
        plan.insert.push({ userId, entry });
      } else if (
        !row.active ||
        row.source !== source ||
        row.name !== entry.name ||
        (row.description ?? null) !== (entry.description ?? null)
      ) {
        plan.update.push({ id: row.id, entry });
      }
    }
  }

  for (const row of existing) {
    if (row.active && row.source !== 'manual' && !wanted.has(key(row.userId, row.code))) {
      plan.deactivate.push({ id: row.id });
    }
  }
  return plan;
}
