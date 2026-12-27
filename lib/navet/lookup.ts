import pool from '@/lib/db';
import { maskPersonnummer } from '@/lib/personnummer';
import { getSettings } from '@/lib/settings/store';
import { hamta, NavetError } from './client';
import { toLookupResult, type LookupResult } from './map';

/**
 * Uppslag av arbetstagarens personuppgifter i folkbokföringen. Varje uppslag loggas med vem som
 * frågade, om vem och med vilket resultat.
 */

export async function isLookupEnabled(): Promise<boolean> {
  return (await getSettings('navet')).enabled;
}

export async function logLookup(userId: string, personalNumber: string, outcome: string, correlationId: string) {
  await pool.execute(
    'INSERT INTO person_lookup_log (user_id, personal_number, outcome, correlation_id) VALUES (?, ?, ?, ?)',
    [userId, personalNumber, outcome, correlationId]
  );
}

/** personalNumber ska redan vara tolkat till 12 siffror */
export async function lookupPerson(userId: string, personalNumber: string): Promise<LookupResult> {
  const settings = await getSettings('navet');
  if (!settings.enabled) throw new NavetError('Uppslag i folkbokföringen är inte aktiverat', 409);

  try {
    const { response, correlationId } = await hamta(settings, personalNumber);
    const result = toLookupResult(response, personalNumber);
    await logLookup(userId, personalNumber, result.outcome, correlationId);
    return result;
  } catch (error) {
    await logLookup(userId, personalNumber, 'error', '').catch(() => undefined);
    console.error(`Navet lookup ${maskPersonnummer(personalNumber)} failed:`, (error as Error).message);
    throw error instanceof NavetError ? error : new NavetError('Kunde inte nå Skatteverket');
  }
}
