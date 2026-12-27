import { createHash, randomInt, timingSafeEqual } from 'crypto';
import { getBranding } from '@/lib/branding';
import pool from '@/lib/db';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * Engångskod för installationsguiden. Skrivs i serverloggen vid start när ingen admin finns, så att
 * bara den som har tillgång till servern kan skapa den första administratören.
 */

const ROW = 'setup_code';
// Utan lätt förväxlade tecken (0/O, 1/I/L)
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');
const normalize = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

function newCode(): string {
  const chars = Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]);
  return [chars.slice(0, 4), chars.slice(4, 8), chars.slice(8)].map((g) => g.join('')).join('-');
}

/**
 * Skapar en ny kod om ingen finns eller om den är äldre än 10 minuter (en omstart ger alltså en ny kod).
 * Bara den instans vars kod faktiskt sparades loggar den, så flera instanser ger inte olika koder.
 */
export async function issueSetupCode(): Promise<void> {
  const code = newCode();
  const hash = sha256(normalize(code));
  await pool.execute(
    `INSERT INTO system_settings (name, value, updated_by) VALUES (?, ?, 'setup')
     ON DUPLICATE KEY UPDATE value = IF(updated_at < NOW() - INTERVAL 10 MINUTE, VALUES(value), value)`,
    [ROW, JSON.stringify({ hash })]
  );
  // Läs tillbaka: bara om just vår kod sparades skriver vi ut den. (affectedRows går inte att lita på,
  // mysql2 räknar matchade rader även när värdet inte ändrades.)
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT value FROM system_settings WHERE name = ?', [ROW]);
  const stored = rows[0] ? (JSON.parse(rows[0].value as string) as { hash: string }).hash : null;
  const { appName } = await getBranding();
  if (stored === hash) {
    console.warn(
      [
        '',
        '================================================================',
        `  ${appName} är inte konfigurerad ännu.`,
        '  Öppna appen i webbläsaren och ange installationskoden:',
        '',
        `      ${code}`,
        '',
        '  Koden gäller tills guiden skapat den första administratören.',
        '  Starta om tjänsten för att få en ny kod.',
        '================================================================',
        '',
      ].join('\n')
    );
  } else {
    console.warn(`${appName} är inte konfigurerad: installationskoden finns i loggen från den instans som startade först.`);
  }
}

export async function verifySetupCode(code: string): Promise<boolean> {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT value FROM system_settings WHERE name = ?', [ROW]);
  if (!rows[0]) return false;
  const { hash } = JSON.parse(rows[0].value as string) as { hash: string };
  const given = Buffer.from(sha256(normalize(code)), 'hex');
  return timingSafeEqual(given, Buffer.from(hash, 'hex'));
}

export async function consumeSetupCode(): Promise<void> {
  await pool.execute('DELETE FROM system_settings WHERE name = ?', [ROW]);
}
