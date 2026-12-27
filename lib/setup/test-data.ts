/* eslint-disable @typescript-eslint/naming-convention -- nycklarna är databasens tabell- och kolumnnamn */
import pool from '@/lib/db';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';

/**
 * Minimal testdata för testläget: ett litet urval titlar, ansvarskoder, avtal m.m. så att hela flödet
 * (skapa ärende, signera, exportera) går att prova. Idempotent: en rad läggs bara in om dess kod saknas.
 */

type Row = Record<string, string | number | null>;

// Tabell -> rader (code/name/...). Ordningen ger id 1, 2, ... i en tom databas (t.ex. Timlön = 2).
const reference: Record<string, { key: string; rows: Row[] }> = {
  case_employment_forms: {
    key: 'code',
    rows: [
      { code: 'PERMANENT', name: 'Tillsvidareanställning', description: 'Anställning utan slutdatum' },
      { code: 'FIXED_TERM', name: 'Tidsbegränsad anställning', description: 'Anställning med slutdatum' },
    ],
  },
  temporary_employment_types: {
    key: 'code',
    rows: [
      { code: 'VIKARIAT', name: 'Vikariat', description: 'Ersätter ordinarie anställd' },
      { code: 'SAVA', name: 'Särskild visstidsanställning', description: 'Visstid enligt LAS' },
    ],
  },
  positions: {
    key: 'position_code',
    rows: [
      { position_code: 'TEST_USK', name: 'Undersköterska', description: 'Vård och omsorg' },
      { position_code: 'TEST_LAR', name: 'Lärare', description: 'Grundskola' },
      { position_code: 'TEST_IT', name: 'IT-specialist', description: 'IT-avdelningen' },
      { position_code: 'TEST_HL', name: 'Handläggare', description: 'Administration' },
    ],
  },
  collective_agreements: {
    key: 'code',
    rows: [{ code: 'AB', name: 'Allmänna bestämmelser (AB)', description: 'Kollektivavtal för kommunalt anställda' }],
  },
  regulations: {
    key: 'code',
    rows: [{ code: 'LAS', name: 'Lagen om anställningsskydd (LAS)', description: 'Anställningsskydd' }],
  },
  fulltime_standards: {
    key: 'code',
    rows: [
      { code: 'AB_40', name: 'AB 40 tim/vecka', hours_per_week: 40, description: 'Heltid enligt AB' },
      { code: 'AB_3825', name: 'AB 38,25 tim/vecka', hours_per_week: 38.25, description: 'Heltid vid schemalagd tid' },
    ],
  },
  salary_types: {
    key: 'code',
    rows: [
      { code: 'MONTHLY', name: 'Månadslön', description: 'Fast månadslön' },
      { code: 'HOURLY', name: 'Timlön', description: 'Lön per arbetad timme' },
    ],
  },
  leave_salary_options: {
    key: 'code',
    rows: [
      { code: 'STANDARD', name: 'Standard semesterlön', description: 'Semesterlön enligt kollektivavtal' },
      { code: 'FERIE', name: 'Ferielön', description: 'För lärare med ferietjänst' },
    ],
  },
  work_time_types: {
    key: 'code',
    rows: [{ code: 'STANDARD', name: 'Ingen särskild tidtyp', description: 'Normal arbetstid' }],
  },
  register_extract_types: {
    key: 'code',
    rows: [{ code: 'POLICE', name: 'Polisregisterutdrag', description: 'Utdrag ur belastningsregistret' }],
  },
  salary_supplement_notes: {
    key: 'code',
    rows: [{ code: 'ON_CALL', name: 'Beredskap', description: 'Ersättning för beredskap' }],
  },
};

/** Ansvarskoder ges per användare (tabellen kopplar varje kod till en användare) */
const responsibilityCodes = [
  { code: 'TEST-1000', name: 'Kommunledning', responsibility_code: '1000', description: 'Kommunledningskontoret' },
  { code: 'TEST-2000', name: 'Utbildning', responsibility_code: '2000', description: 'Utbildningsförvaltningen' },
  { code: 'TEST-3000', name: 'Vård och omsorg', responsibility_code: '3000', description: 'Vård- och omsorgsförvaltningen' },
  { code: 'TEST-4000', name: 'IT', responsibility_code: '4000', description: 'IT-avdelningen' },
];

async function insertMissing(table: string, key: string, row: Row): Promise<boolean> {
  const cols = Object.keys(row);
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO ${table} (${cols.join(', ')}) SELECT ${cols.map(() => '?').join(', ')} FROM DUAL
     WHERE NOT EXISTS (SELECT 1 FROM ${table} WHERE ${key} = ?)`,
    [...cols.map((c) => row[c]), row[key]]
  );
  return result.affectedRows > 0;
}

/** Ger en användare testets ansvarskoder (de som saknas) */
export async function giveTestResponsibilityCodes(userId: string): Promise<number> {
  let added = 0;
  for (const rc of responsibilityCodes) {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO responsibility_codes (user_id, code, name, responsibility_code, description)
       SELECT ?, ?, ?, ?, ? FROM DUAL
       WHERE NOT EXISTS (SELECT 1 FROM responsibility_codes WHERE user_id = ? AND responsibility_code = ?)`,
      [userId, rc.code, rc.name, rc.responsibility_code, rc.description, userId, rc.responsibility_code]
    );
    added += result.affectedRows;
  }
  return added;
}

/** Om testdata redan lagts in (avgörs av testets första titel) */
export async function hasTestData(): Promise<boolean> {
  const [rows] = await pool.execute<RowDataPacket[]>("SELECT 1 FROM positions WHERE position_code = 'TEST_USK' LIMIT 1");
  return rows.length > 0;
}

/** Lägger in testdata och ger alla aktiva användare testets ansvarskoder. Returnerar antal nya rader per tabell. */
export async function seedTestData(): Promise<Record<string, number>> {
  const added: Record<string, number> = {};
  for (const [table, { key, rows }] of Object.entries(reference)) {
    added[table] = 0;
    for (const row of rows) if (await insertMissing(table, key, row)) added[table]++;
  }
  const [users] = await pool.execute<RowDataPacket[]>('SELECT id FROM users WHERE disabled = 0');
  added.responsibility_codes = 0;
  for (const u of users) added.responsibility_codes += await giveTestResponsibilityCodes(u.id as string);
  return added;
}
