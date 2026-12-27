import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';

/**
 * Ärendets enhet: ansvarskoden och enhetens namn, t.ex. "1000 - Kommunledning". Sparas på ärendet
 * (employment_details.organizational_unit) när det sparas, så att det som visas, signeras och
 * exporteras inte ändras om ansvarskodens namn ändras senare.
 */

type Db = Pool | PoolConnection;

export function formatUnit(code: string, name: string | null | undefined): string {
  const n = name?.trim();
  return n && n !== code ? `${code} - ${n}` : code;
}

/** Namnet för koden; i första hand från den angivna användarens (chefens) egna kod */
export async function lookupUnitName(db: Db, code: string, preferUserId?: string): Promise<string | null> {
  const [rows] = await db.execute<RowDataPacket[]>(
    `SELECT name FROM responsibility_codes WHERE responsibility_code = ?
     ORDER BY (user_id = ?) DESC, active DESC, id LIMIT 1`,
    [code, preferUserId ?? '']
  );
  return (rows[0]?.name as string | undefined) ?? null;
}

/** Sätter ärendets enhet utifrån ansvarskoden; körs efter varje sparning av ärendet */
export async function storeCaseUnit(db: Db, caseId: string | number): Promise<void> {
  const [rows] = await db.execute<RowDataPacket[]>(
    `SELECT ed.responsibility_code, ec.created_by
     FROM employment_details ed JOIN employment_cases_new ec ON ec.id = ed.case_id
     WHERE ed.case_id = ?`,
    [caseId]
  );
  if (!rows[0]) return;
  const code = (rows[0].responsibility_code as string | null)?.trim();
  const label = code ? formatUnit(code, await lookupUnitName(db, code, rows[0].created_by as string)) : null;
  await db.execute('UPDATE employment_details SET organizational_unit = ? WHERE case_id = ?', [label, caseId]);
}
