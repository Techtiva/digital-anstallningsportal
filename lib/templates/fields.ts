/**
 * Fältgrupper som kan ingå i en anställningsmall. Klientsäker: används både när mallen sparas
 * (servern plockar ut grupperna ur ärendet) och när den används (formuläret fylls i).
 */

type Section = 'recruiter' | 'employee' | 'employmentDetails' | 'salaryInfo';

export interface TemplateGroup {
  key: string;
  label: string;
  description: string;
  /** Förvalt när en ny mall skapas */
  defaultOn: boolean;
  fields: Partial<Record<Section, string[]>>;
}

export const TEMPLATE_GROUPS: TemplateGroup[] = [
  {
    key: 'recruiter',
    label: 'Ansvarskod',
    description: 'Rekryterarens ansvarskod',
    defaultOn: true,
    fields: { recruiter: ['responsibilityCode'] },
  },
  {
    key: 'person',
    label: 'Personuppgifter',
    description: 'Namn, personnummer och rekryteringsväg – för återanställning av samma person',
    defaultOn: true,
    fields: { employee: ['personalNumber', 'firstName', 'lastName', 'recruitmentPath'] },
  },
  {
    key: 'contact',
    label: 'Kontaktuppgifter',
    description: 'Adress, e-post och telefon',
    defaultOn: true,
    fields: { employee: ['address', 'postalCode', 'city', 'email', 'phone'] },
  },
  {
    key: 'position',
    label: 'Befattning och anställningsform',
    description: 'Titel, anställningsform, arbetsplats och chef',
    defaultOn: true,
    fields: {
      employmentDetails: [
        'jobTitle',
        'position',
        'employmentType',
        'temporaryEmploymentType',
        'repeatedTemporaryEmployment',
        'workplace',
        'manager',
      ],
    },
  },
  {
    key: 'terms',
    label: 'Villkor',
    description: 'Sysselsättningsgrad, avtal, regelverk, semester, heltidsmått och arbetstid',
    defaultOn: true,
    fields: {
      employmentDetails: [
        'employmentLevel',
        'collectiveAgreement',
        'regulations',
        'regulation',
        'holidayType',
        'leaveSalaryOption',
        'fullTimeStandard',
        'fulltimeStandard',
        'workingHours',
        'workTimeTypeCode',
        'workTimeType',
        'exemptFromOvertimeCompensation',
        'secondaryOccupation',
        'secondaryOccupationDescription',
        'partTimeApplication',
        'adjustmentDueToSicknessBenefit',
      ],
    },
  },
  {
    key: 'salary',
    label: 'Lön och lönetillägg',
    description: 'Löneform, månads- eller timlön och lönetillägg',
    defaultOn: true,
    fields: {
      employmentDetails: ['salaryType', 'salarySupplements'],
      salaryInfo: ['salaryType', 'monthlySalary', 'hourlySalary'],
    },
  },
  {
    key: 'accounting',
    label: 'Kontering',
    description: 'Konteringsraderna',
    defaultOn: true,
    fields: { salaryInfo: ['sections'] },
  },
  {
    key: 'period',
    label: 'Anställningsperiod',
    description: 'Start- och slutdatum – oftast nya vid återanställning',
    defaultOn: false,
    fields: { employmentDetails: ['startDate', 'endDate'] },
  },
  {
    key: 'registerExtracts',
    label: 'Belastningsregister',
    description: 'Krav på utdrag och tidigare uppvisade utdrag',
    defaultOn: false,
    fields: {
      employmentDetails: ['requiresCriminalRecord', 'criminalRecordRequired', 'criminalRecordValidUntil'],
      employee: ['registerExtracts'],
    },
  },
];

export const TEMPLATE_GROUP_KEYS = TEMPLATE_GROUPS.map((g) => g.key);
export const DEFAULT_TEMPLATE_GROUPS = TEMPLATE_GROUPS.filter((g) => g.defaultOn).map((g) => g.key);

export type TemplateFormData = Partial<Record<Section, Record<string, unknown>>>;

/** Plockar ut de valda gruppernas fält ur ett ärendes formulärdata */
export function pickTemplateData(formData: TemplateFormData, groups: string[]): TemplateFormData {
  const result: TemplateFormData = {};
  for (const group of TEMPLATE_GROUPS.filter((g) => groups.includes(g.key))) {
    for (const [section, fields] of Object.entries(group.fields) as [Section, string[]][]) {
      const source = formData[section] ?? {};
      for (const field of fields) {
        if (field in source) {
          result[section] = { ...result[section], [field]: source[field] };
        }
      }
    }
  }
  return result;
}

/** Lägger mallens fält över formulärets nuvarande värden, sektion för sektion */
export function applyTemplateData<T extends Partial<Record<Section, object>>>(
  current: T,
  template: TemplateFormData
): Partial<T> {
  const merged: Partial<Record<Section, object>> = {};
  for (const [section, values] of Object.entries(template) as [Section, Record<string, unknown>][]) {
    merged[section] = { ...(current[section] ?? {}), ...values };
  }
  return merged as Partial<T>;
}

export function groupLabels(groups: string[]): string[] {
  return TEMPLATE_GROUPS.filter((g) => groups.includes(g.key)).map((g) => g.label);
}
