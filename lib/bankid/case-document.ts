import { createHash } from 'crypto';
import type { UiCase } from '@/types/case-detail';

/**
 * Det som signeras med BankID: avtalsinnehållet i ett ärende som kanonisk JSON, och dess SHA-256.
 * Chef och arbetstagare signerar samma hash, så ändras ärendet efter chefens signatur stämmer den
 * inte längre och arbetstagarens länk slutar gälla. Historik och signaturer ingår inte.
 */

const TIME_ZONE = 'Europe/Stockholm';

// Värden från databasen: datum som Date (eller sträng), DECIMAL som sträng
type Value = string | number | boolean | Date | null | undefined;

function day(value: Value): string | null {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  // sv-SE ger ÅÅÅÅ-MM-DD
  return new Intl.DateTimeFormat('sv-SE', { timeZone: TIME_ZONE }).format(date);
}

function num(value: Value): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
}

const str = (value: Value): string => (value === null || value === undefined ? '' : String(value).trim());

export interface SigningDocument {
  /** Kanonisk JSON (fast fältordning) som hashas */
  canonical: string;
  hash: string;
}

export function buildSigningDocument(c: UiCase): SigningDocument {
  const e = c.employee;
  const d = c.employmentDetails;
  const s = c.salaryInfo;

  // Fältordningen är del av formatet; ändra den inte utan att räkna med att gamla hashar slutar matcha
  const content = {
    caseId: str(c.id),
    employee: {
      personalNumber: str(e.personalNumber),
      firstName: str(e.firstName),
      lastName: str(e.lastName),
      address: str(e.address),
    },
    employment: {
      jobTitle: str(d.jobTitle),
      department: str(d.department),
      employmentType: str(d.employmentType),
      employmentSubtype: str(d.employmentSubtype),
      startDate: day(d.startDate),
      endDate: day(d.endDate),
      employmentLevel: num(d.employmentLevel),
      workplace: str(d.workplace),
      collectiveAgreement: str(d.collectiveAgreement),
      regulation: str(d.regulation),
      leaveSalaryOption: str(d.leaveSalaryOption),
      workingHours: str(d.workingHours),
      fullTimeStandard: str(d.fullTimeStandard),
      workingTimeCondition: str(d.workingTimeCondition),
      secondaryOccupation: Boolean(d.secondaryOccupation),
      overtimeExemption: Boolean(d.overtimeExemption),
      partTimeApplication: Boolean(d.partTimeApplication),
    },
    salary: {
      salaryType: str(s.salaryType),
      monthlySalary: num(s.monthlySalary),
      hourlySalary: num(s.hourlySalary),
      accounting: s.sections.map((row) => ({
        percentage: num(row.percentage),
        responsibilityCode: str(row.responsibility_code ?? row.responsibilityCode),
        operation: str(row.operation),
        activity: str(row.activity),
        object: str(row.object),
        project: str(row.project),
      })),
      supplements: c.salarySupplements.map((sup) => ({
        name: str(sup.supplement_name),
        amount: num(sup.amount),
        validFrom: day(sup.valid_from),
        validUntil: day(sup.valid_until),
      })),
    },
  };

  const canonical = JSON.stringify(content);
  return {
    canonical,
    hash: createHash('sha256').update(canonical, 'utf8').digest('hex'),
  };
}

export type Signer = 'manager' | 'employee';

/** Inledningstexterna per roll, med platshållare (se signingTextSchema) */
export interface SigningTexts {
  managerText: string;
  employeeText: string;
}

// BankID:s gräns är 40 000 tecken efter base64; marginal för UTF-8
const MAX_VISIBLE_CHARS = 20_000;

/** Ta bort tecken som är formatering i simpleMarkdownV1, så att data inte ändrar texten */
const plain = (value: Value): string => str(value).replace(/[*+`#]/g, '').replace(/\s+/g, ' ').trim();

// Visas som ÅÅÅÅ-MM-DD, som i resten av tjänsten (day() ger redan det formatet i svensk tid)
const longDate = (value: Value): string | null => day(value);

const kronor = (value: Value): string | null => {
  const n = num(value);
  return n ? new Intl.NumberFormat('sv-SE', { style: 'currency', currency: 'SEK', maximumFractionDigits: 0 }).format(n) : null;
};

/** "*Etikett:* värde" per rad; rader utan värde utelämnas */
function section(title: string, rows: [string, string | null | false | undefined][]): string | null {
  const lines = rows.filter(([, v]) => v).map(([label, v]) => `*${label}:* ${v as string}`);
  return lines.length > 0 ? [`## ${title}`, ...lines].join('\n') : null;
}

/**
 * Det som visas i BankID-appen (simpleMarkdownV1). Inledningen skiljer sig mellan chef och
 * arbetstagare; villkoren är desamma. Själva signaturen gäller dokumentets hash
 * (userNonVisibleData), som anges sist så att den går att jämföra med ärendet.
 */
export function signingVisibleText(c: UiCase, signer: Signer, texts: SigningTexts, hash: string): string {
  const e = c.employee;
  const d = c.employmentDetails;
  const s = c.salaryInfo;
  const name = plain(`${e.firstName} ${e.lastName}`);
  const start = longDate(d.startDate);
  const end = longDate(d.endDate);
  const type = [plain(d.employmentType), plain(d.employmentSubtype)].filter(Boolean).join(', ');

  const values: Record<string, string> = {
    namn: name,
    befattning: plain(d.jobTitle) || 'anställd',
    enhet: plain(d.department),
    anställningsform: type,
    startdatum: start ?? '',
    ärende: plain(c.id),
  };
  const intro = (signer === 'manager' ? texts.managerText : texts.employeeText).replace(
    /\{([a-zåäö]+)\}/gi,
    (match, key: string) => values[key.toLowerCase()] ?? match
  );

  const level = num(d.employmentLevel);
  const supplements = c.salarySupplements
    .map((sup) => {
      const period = [longDate(sup.valid_from), longDate(sup.valid_until)].filter(Boolean).join(' – ');
      return [plain(sup.supplement_name), kronor(sup.amount), period && `(${period})`].filter(Boolean).join(' ');
    })
    .filter(Boolean);
  const yes = (v: boolean | undefined) => (v ? 'Ja' : null);

  const parts = [
    `# Anställningsavtal, ärende #${plain(c.id)}`,
    intro,
    section('Arbetstagare', [
      ['Namn', name],
      ['Personnummer', maskPersonalNumber(e.personalNumber)],
    ]),
    section('Anställning', [
      ['Befattning', plain(d.jobTitle)],
      ['Enhet', plain(d.department)],
      ['Anställningsform', type],
      ['Tillträde', start],
      ['Till och med', end ?? (start ? 'Tills vidare' : null)],
      ['Sysselsättningsgrad', level ? `${level} %` : null],
      ['Arbetsplats', plain(d.workplace)],
      ['Arbetstid', plain(d.workingHours)],
      ['Heltidsmått', plain(d.fullTimeStandard)],
      ['Arbetstidsvillkor', plain(d.workingTimeCondition)],
    ]),
    section('Lön', [
      ['Löneform', plain(s.salaryType)],
      ['Månadslön', kronor(s.monthlySalary)],
      ['Timlön', kronor(s.hourlySalary)],
      ['Lönetillägg', supplements.join('; ')],
    ]),
    section('Villkor', [
      ['Kollektivavtal', plain(d.collectiveAgreement)],
      ['Regelverk', plain(d.regulation)],
      ['Semester', plain(d.leaveSalaryOption)],
      ['Bisyssla', d.secondaryOccupation ? ['Ja', plain(d.secondaryOccupationDescription)].filter(Boolean).join(', ') : 'Nej'],
      ['Undantagen från övertidsersättning', yes(d.overtimeExemption)],
      ['Upprepad tidsbegränsad anställning', yes(d.repeatedTemporaryEmployment)],
      ['Anpassning på grund av sjukersättning', yes(d.adjustmentDueToSicknessBenefit)],
    ]),
    `Dokumentets kontrollsumma: ${hash.slice(0, 16)}`,
  ];
  const text = parts.filter(Boolean).join('\n\n');
  return text.length > MAX_VISIBLE_CHARS ? `${text.slice(0, MAX_VISIBLE_CHARS - 1)}…` : text;
}

/** ÅÅÅÅMMDD-XXXX, för visning */
export function maskPersonalNumber(personalNumber: string | null | undefined): string {
  const digits = (personalNumber ?? '').replace(/\D/g, '');
  if (digits.length === 12) return `${digits.slice(0, 8)}-XXXX`;
  if (digits.length === 10) return `${digits.slice(0, 6)}-XXXX`;
  return '';
}

/** BankID kräver 12 siffror (ÅÅÅÅMMDDNNNN); returnerar null om personnumret inte går att använda */
export function normalizePersonalNumber(personalNumber: string | null | undefined): string | null {
  const digits = (personalNumber ?? '').replace(/\D/g, '');
  return digits.length === 12 ? digits : null;
}
