import pool from '@/lib/db';
import type { SetupSettings } from '@/lib/settings/schema';
import { getRedactedSettings, saveSettings } from '@/lib/settings/store';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * Installationsstatus: om guiden är klar och om systemet körs i test- eller produktionsläge.
 * En befintlig installation (har SystemAdmin men ingen sparad status) räknas som klar, i produktionsläge.
 */

export interface SetupState {
  completed: boolean;
  mode: SetupSettings['mode'];
  /** Ingen aktiv SystemAdmin finns: guiden börjar med att skapa en */
  needsAdmin: boolean;
  /** Lokala konton (e-post + lösenord): under installationen och i testläge */
  localLogin: boolean;
}

export async function hasSystemAdmin(): Promise<boolean> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT 1 FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'SystemAdmin' AND u.disabled = 0 LIMIT 1`
  );
  return rows.length > 0;
}

export async function getSetupState(): Promise<SetupState> {
  const { value, source } = await getRedactedSettings('setup');
  const setup = value as SetupSettings;
  const needsAdmin = !(await hasSystemAdmin());
  const completed = source === 'db' ? setup.completed : !needsAdmin;
  return { completed, mode: setup.mode, needsAdmin, localLogin: !completed || setup.mode === 'test' };
}

export async function saveSetupState(change: Partial<SetupSettings>, userId: string): Promise<void> {
  const { value } = await getRedactedSettings('setup');
  await saveSettings('setup', { ...(value as SetupSettings), ...change }, userId);
}
