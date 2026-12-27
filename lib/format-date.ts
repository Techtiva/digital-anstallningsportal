/**
 * Datum och tider visas alltid som ÅÅÅÅ-MM-DD respektive ÅÅÅÅ-MM-DD TT:MM, i svensk tid.
 * Klientsäker: används i gränssnittet, PDF-exporten och BankID-texten.
 */

const TIME_ZONE = 'Europe/Stockholm';

const dateFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const timeFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

type DateValue = string | number | Date | null | undefined;

// Ett rent kalenderdatum (t.ex. tillträdesdag) ska inte flyttas av tidszoner
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function toDate(value: DateValue): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 2026-11-02; tomt eller ogiltigt värde ger fallback */
export function formatDate(value: DateValue, fallback = ''): string {
  if (typeof value === 'string' && DATE_ONLY.test(value)) return value;
  const date = toDate(value);
  return date ? dateFormat.format(date) : fallback;
}

/** 2026-10-30 17:18; tomt eller ogiltigt värde ger fallback */
export function formatDateTime(value: DateValue, fallback = ''): string {
  if (typeof value === 'string' && DATE_ONLY.test(value)) return value;
  const date = toDate(value);
  return date ? `${dateFormat.format(date)} ${timeFormat.format(date)}` : fallback;
}
