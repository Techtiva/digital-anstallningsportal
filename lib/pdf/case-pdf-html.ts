import { statusConfigMap } from '@/lib/case-helpers';
import type { UiCase } from '@/types/case-detail';
import { formatDate as formatYmd, formatDateTime as formatYmdTime } from '../format-date';

/**
 * HTML för PDF-exporten av ett anställningsärende, renderas till PDF av Gotenberg.
 * Allt innehåll escapas och dokumentet är helt fristående (ingen JS, inga externa resurser),
 * eftersom PDF-tjänsten bara tillåter de uppladdade filerna.
 */

// Värden kommer direkt från databasen här: datum som Date, DECIMAL som sträng
type Value = string | number | boolean | Date | null | undefined;

const TIME_ZONE = 'Europe/Stockholm';

function esc(value: Value): string {
  if (value === null || value === undefined || value === '') return '–';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toDate(value: Value): Date | null {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// ÅÅÅÅ-MM-DD (TT:MM) i svensk tid, som i resten av tjänsten
function formatDate(value: Value): string {
  return formatYmd(toDate(value), '–');
}

function formatDateTime(value: Value): string {
  return formatYmdTime(toDate(value), '–');
}

function formatMoney(value: Value): string {
  const amount = Number(value);
  if (value === null || value === undefined || value === '' || Number.isNaN(amount) || amount === 0) return '–';
  return new Intl.NumberFormat('sv-SE', { style: 'currency', currency: 'SEK', maximumFractionDigits: 2 }).format(amount);
}

const yesNo = (value: Value) => (value ? 'Ja' : 'Nej');

const signatureTypes: Record<string, string> = { manager: 'Chef', employee: 'Arbetstagare' };

/** Två kolumner med etikett/värde. Värden escapas här. */
function fields(rows: [string, string][]): string {
  return `<dl class="fields">${rows
    .map(([label, value]) => `<div class="field"><dt>${esc(label)}</dt><dd>${value}</dd></div>`)
    .join('')}</dl>`;
}

function table(headers: string[], rows: string[][], empty: string): string {
  if (rows.length === 0) return `<p class="empty">${esc(empty)}</p>`;
  return `<table><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows
    .map((cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;
}

const section = (title: string, body: string) => `<section><h2>${esc(title)}</h2>${body}</section>`;

const styles = (accent: string) => `
  @page { size: A4; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Roboto, "Helvetica Neue", Arial, "DejaVu Sans", sans-serif;
    font-size: 10pt; color: #111827; margin: 0; line-height: 1.4; }
  header { border-bottom: 2px solid ${accent}; padding-bottom: 10px; margin-bottom: 16px; }
  h1 { font-size: 18pt; margin: 0 0 6px; }
  .meta { color: #4b5563; display: flex; gap: 18px; flex-wrap: wrap; }
  .status { font-weight: 600; color: #1e40af; }
  section { margin-bottom: 16px; break-inside: avoid; }
  h2 { font-size: 12pt; margin: 0 0 8px; padding-bottom: 4px; border-bottom: 1px solid #e5e7eb; color: ${accent}; }
  .fields { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; margin: 0; }
  .field { break-inside: avoid; }
  dt { font-size: 8.5pt; color: #6b7280; }
  dd { margin: 0; font-weight: 500; white-space: pre-wrap; }
  table { width: 100%; border-collapse: collapse; font-size: 9pt; }
  th { text-align: left; background: #f3f4f6; color: #374151; font-weight: 600; }
  th, td { padding: 5px 6px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
  tr { break-inside: avoid; }
  .empty { color: #6b7280; font-style: italic; margin: 0; }
`;

/** Tjänstens namn och huvudfärg från Systeminställningar > Utseende */
export interface PdfBranding {
  appName: string;
  primaryColor: string;
}

export function renderCasePdfHtml(
  c: UiCase,
  exportedBy: string,
  exportedAt: Date,
  branding: PdfBranding
): { index: string; footer: string } {
  const e = c.employee;
  const d = c.employmentDetails;
  const r = c.recruiter;
  const s = c.salaryInfo;
  const fullName = `${e.firstName} ${e.lastName}`.trim();

  const body = [
    section(
      'Arbetstagare',
      fields([
        ['Namn', esc(fullName)],
        ['Personnummer', esc(e.personalNumber)],
        ['E-post', esc(e.email)],
        ['Telefon', esc(e.phone)],
        ['Adress', esc(e.address)],
      ])
    ),
    section(
      'Anställningsuppgifter',
      fields([
        ['Befattning', esc(d.jobTitle)],
        ['Avdelning', esc(d.department)],
        ['Anställningsform', esc(d.employmentType)],
        ['Typ av tidsbegränsad anställning', esc(d.employmentSubtype)],
        ['Startdatum', esc(formatDate(d.startDate))],
        ['Slutdatum', esc(formatDate(d.endDate))],
        ['Sysselsättningsgrad', esc(d.employmentLevel ? `${Number(d.employmentLevel)} %` : '')],
        ['Arbetsplats', esc(d.workplace)],
        ['Kollektivavtal', esc(d.collectiveAgreement)],
        ['Reglemente', esc(d.regulation)],
        ['Rekryteringskanal', esc(d.recruitmentChannel)],
        ['Semesterlön/ledighet', esc(d.leaveSalaryOption)],
        ['Arbetstid', esc(d.workingHours)],
        ['Heltidsmått', esc(d.fullTimeStandard)],
        ['Arbetstidsvillkor', esc(d.workingTimeCondition)],
        ['Bisyssla', esc(yesNo(d.secondaryOccupation))],
        ['Beskrivning av bisyssla', esc(d.secondaryOccupation ? d.secondaryOccupationDescription : '')],
        ['Upprepad tidsbegränsad anställning', esc(yesNo(d.repeatedTemporaryEmployment))],
        ['Registerutdrag krävs', esc(yesNo(d.criminalRecordRequired))],
        ['Registerutdrag giltigt till', esc(formatDate(d.criminalRecordValidUntil))],
        ['Undantag från övertidsersättning', esc(yesNo(d.overtimeExemption))],
        ['Ansökan om deltid', esc(yesNo(d.partTimeApplication))],
        ['Anpassning p.g.a. sjukersättning', esc(yesNo(d.adjustmentDueToSicknessBenefit))],
      ])
    ),
    section(
      'Rekryterare',
      fields([
        ['Namn', esc(r.name)],
        ['E-post', esc(r.email)],
        ['Telefon', esc(r.phone)],
        ['Ansvarskod', esc(r.responsibilityCode)],
        ['Enhet', esc(r.responsibilityDepartment)],
      ])
    ),
    section(
      'Lön',
      fields([
        ['Lönetyp', esc(s.salaryType)],
        ['Månadslön', esc(formatMoney(s.monthlySalary))],
        ['Timlön', esc(formatMoney(s.hourlySalary))],
      ])
    ),
    section(
      'Kontering',
      table(
        ['Andel', 'Ansvarskod', 'Verksamhet', 'Aktivitet', 'Objekt', 'Projekt'],
        s.sections.map((row) => [
          esc(row.percentage !== undefined && row.percentage !== null ? `${Number(row.percentage)} %` : ''),
          esc(row.responsibility_code ?? row.responsibilityCode),
          esc(row.operation),
          esc(row.activity),
          esc(row.object),
          esc(row.project),
        ]),
        'Inga konteringsrader'
      )
    ),
    section(
      'Lönetillägg',
      table(
        ['Tillägg', 'Belopp', 'Från', 'Till', 'Anteckning'],
        c.salarySupplements.map((sup) => [
          esc(sup.supplement_name),
          esc(formatMoney(sup.amount)),
          esc(formatDate(sup.valid_from)),
          esc(formatDate(sup.valid_until)),
          esc(sup.notes),
        ]),
        'Inga lönetillägg'
      )
    ),
    section(
      'Registerutdrag',
      table(
        ['Typ', 'Utfärdat', 'Giltigt till', 'Anteckning'],
        c.registerExtracts.map((ext) => [
          esc(ext.type_name),
          esc(formatDate(ext.issued_date)),
          esc(formatDate(ext.valid_until)),
          esc(ext.notes),
        ]),
        'Inga registerutdrag'
      )
    ),
    section(
      'Signaturer',
      table(
        ['Typ', 'Signerad av', 'Personnummer', 'Metod', 'Tidpunkt'],
        c.signatures.map((sig) => [
          esc(signatureTypes[sig.signature_type] ?? sig.signature_type),
          esc(sig.user_name),
          esc(sig.personal_number_masked),
          esc(sig.signing_method === 'bankid' ? 'BankID' : 'Utan e-legitimation'),
          esc(formatDateTime(sig.signed_at)),
        ]),
        'Ärendet är inte signerat'
      )
    ),
    section(
      'Ärendehistorik',
      table(
        ['Tidpunkt', 'Händelse', 'Av'],
        c.timeline.map((t) => [esc(formatDateTime(t.date)), esc(t.action), esc(t.user)]),
        'Ingen historik'
      )
    ),
  ].join('');

  const index = `<!doctype html>
<html lang="sv"><head><meta charset="utf-8"><title>Anställningsärende #${esc(c.id)}</title><style>${styles(branding.primaryColor)}</style></head>
<body>
  <header>
    <h1>Anställningsärende #${esc(c.id)}${fullName ? ` – ${esc(fullName)}` : ''}</h1>
    <div class="meta">
      <span class="status">${esc(statusConfigMap[c.status]?.label ?? c.status)}</span>
      <span>Skapad: ${esc(formatDateTime(c.createdAt))}</span>
      <span>Uppdaterad: ${esc(formatDateTime(c.updatedAt))}</span>
    </div>
  </header>
  ${body}
</body></html>`;

  // Chromium's sidfot renderas separat och behöver egna stilar; pageNumber/totalPages fylls i av Chromium
  const footer = `<!doctype html>
<html lang="sv"><head><meta charset="utf-8"><style>
  html, body { margin: 0; padding: 0; width: 100%; }
  .footer { font-family: "Segoe UI", Roboto, Arial, "DejaVu Sans", sans-serif; font-size: 8pt; color: #6b7280;
    width: 100%; box-sizing: border-box; padding: 0 0.6in; display: flex; justify-content: space-between; }
</style></head>
<body><div class="footer">
  <span>${esc(branding.appName)} · Anställningsärende #${esc(c.id)} · Exporterad ${esc(formatDateTime(exportedAt))} av ${esc(exportedBy)}</span>
  <span>Sida <span class="pageNumber"></span> av <span class="totalPages"></span></span>
</div></body></html>`;

  return { index, footer };
}
