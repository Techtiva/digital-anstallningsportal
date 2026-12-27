/**
 * Personnummer och samordningsnummer. Klientsäker: används i formuläret, valideringen, LDAP/SCIM-synken
 * och BankID-signeringen. Lagras alltid som 12 siffror (ÅÅÅÅMMDDNNNK).
 */

/** Luhn-kontroll på de tio sista siffrorna */
function luhnOk(tenDigits: string): boolean {
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    let d = Number(tenDigits[i]) * (i % 2 === 0 ? 2 : 1);
    if (d > 9) d -= 9;
    sum += d;
  }
  return sum % 10 === 0;
}

/** Giltigt datum; samordningsnummer har dag + 60 */
function dateOk(year: number, month: number, day: number): boolean {
  const d = day > 60 ? day - 60 : day;
  const date = new Date(Date.UTC(year, month - 1, d));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === d;
}

/**
 * Tolkar ett personnummer i valfritt vanligt format (ÅÅÅÅMMDD-NNNN, ÅÅÅÅMMDDNNNN, ÅÅMMDD-NNNN,
 * ÅÅMMDD+NNNN) och returnerar 12 siffror, eller null om det inte är ett giltigt nummer.
 * Tiosiffriga får sekel efter dagens datum; "+" betyder 100 år eller äldre.
 */
export function parsePersonnummer(input: string | null | undefined, today = new Date()): string | null {
  const raw = (input ?? '').trim();
  if (!/^\d{6}(\d{2})?[-+ ]?\d{4}$/.test(raw)) return null;
  const digits = raw.replace(/\D/g, '');
  let full: string;
  if (digits.length === 12) {
    full = digits;
  } else {
    const yy = Number(digits.slice(0, 2));
    const thisYear = today.getFullYear();
    let year = Math.floor(thisYear / 100) * 100 + yy;
    if (year > thisYear) year -= 100;
    if (raw.includes('+')) year -= 100;
    full = `${year}${digits.slice(2)}`;
  }
  const year = Number(full.slice(0, 4));
  if (year < 1850) return null;
  if (!dateOk(year, Number(full.slice(4, 6)), Number(full.slice(6, 8)))) return null;
  return luhnOk(full.slice(2)) ? full : null;
}

/** Varför ett personnummer inte godtas, för formulärets felmeddelande; null om det är giltigt */
export function personnummerError(input: string | null | undefined): string | null {
  const digits = (input ?? '').replace(/\D/g, '');
  if (!digits) return 'Personnummer är obligatoriskt';
  if (digits.length !== 12 && digits.length !== 10) {
    return `Ange 12 siffror, ÅÅÅÅMMDDNNNN (du har angivit ${digits.length})`;
  }
  return parsePersonnummer(input) ? null : 'Personnumret är inte giltigt (kontrollera datum och kontrollsiffra)';
}

/** ÅÅÅÅMMDD-XXXX: för visning där hela numret inte behövs */
export function maskPersonnummer(value: string | null | undefined): string {
  const digits = (value ?? '').replace(/\D/g, '');
  return digits.length === 12 ? `${digits.slice(0, 8)}-XXXX` : '';
}
