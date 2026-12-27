import { z } from 'zod';
import { parsePersonnummer, personnummerError } from '../personnummer';

// The form sends select values as numeric IDs and number inputs as strings; normalize both here.
/** Code/ID field: accepts string or number, always yields a string. */
const code = (max: number) => z.union([z.string(), z.number()]).transform(String).pipe(z.string().max(max));
/** Numeric field: accepts number or numeric string; empty string counts as not set. */
const numeric = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => {
    if (v === '' || v === null) return undefined;
    return typeof v === 'string' ? Number(v) : v;
  }, schema);
// Data read back from the database (e.g. a case or a template) has NULL for unset columns and
// TINYINT 0/1 for flags; normalize both so they validate like values from the form.
/** Optional field where null counts as not set */
const opt = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === null ? undefined : v), schema.optional());
/** Yes/no field: accepts boolean, 'true'/'false' and 0/1, always yields a boolean */
const flag = () =>
  opt(
    z.preprocess((v) => {
      if (v === 1 || v === '1' || v === 'true') return true;
      if (v === 0 || v === '0' || v === 'false') return false;
      return v;
    }, z.boolean())
  );

const recruiterSchema = z.object({
  responsibilityCode: opt(code(50)),
});

const employeeSchema = z.object({
  // Giltigt person- eller samordningsnummer, lagras som 12 siffror
  personalNumber: z.string().transform((value, ctx) => {
    const parsed = parsePersonnummer(value);
    if (!parsed) ctx.addIssue({ code: 'custom', message: personnummerError(value) ?? 'Ogiltigt personnummer' });
    return parsed ?? value;
  }),
  firstName: z.string().min(1, 'Förnamn är obligatoriskt').max(100),
  lastName: z.string().min(1, 'Efternamn är obligatoriskt').max(100),
  address: opt(z.string().max(200)),
  postalCode: opt(z.string().max(10)),
  city: opt(z.string().max(100)),
  email: z.string().email('Ogiltig e-postadress').max(200).optional().or(z.literal('')),
  phone: opt(z.string().max(30)),
  recruitmentPath: opt(z.string().max(100)),
  registerExtracts: z.array(z.object({
    extractTypeCode: code(50),
    issuedDate: opt(z.string()),
    validUntil: opt(z.string()),
    notes: opt(z.string().max(500)),
  })).optional(),
});

const employmentDetailsSchema = z.object({
  jobTitle: opt(z.string().max(200)),
  employmentType: opt(code(50)),
  limitedEmploymentType: opt(code(100)),
  startDate: opt(z.string()),
  endDate: opt(z.string()),
  employmentPercentage: numeric(z.number().min(1).max(100).optional()),
  workingHours: opt(z.string().max(20)),
  fullTimeStandard: opt(code(50)),
  salaryType: opt(code(50)),
  regulations: opt(code(50)),
  collectiveAgreement: opt(code(50)),
  holidayType: opt(code(100)),
  requiresCriminalRecord: flag(),
  criminalRecordValidUntil: opt(z.string()),
  secondaryOccupation: flag(),
  secondaryOccupationDescription: opt(z.string().max(500)),
  repeatedTemporaryEmployment: flag(),
  exemptFromOvertimeCompensation: flag(),
  workTimeTypeCode: opt(code(50)),
  partTimeApplication: flag(),
  adjustmentDueToSicknessBenefit: flag(),
  department: opt(z.string().max(200)),
  workplace: opt(z.string().max(200)),
  notes: opt(z.string().max(2000)),
  salarySupplements: z.array(z.object({
    supplementNoteCode: opt(code(50)),
    amount: numeric(z.number().optional()),
    validFrom: opt(z.string()),
    validUntil: opt(z.string()),
    notes: opt(z.string().max(500)),
  })).optional(),
});

const sectionSchema = z.object({
  percentage: numeric(z.number().min(0).max(100)),
  responsibilityCode: opt(code(50)),
  operation: opt(code(50)),
  activity: opt(code(50)),
  project: opt(code(50)),
  object: opt(code(50)),
  counterpart: opt(code(50)),
  validFrom: opt(z.string()),
  validTo: opt(z.string()),
  description: opt(z.string().max(200)),
});

const salaryInfoSchema = z.object({
  monthlySalary: numeric(z.number().min(0).optional()),
  hourlyWage: numeric(z.number().min(0).optional()),
  sections: z.array(sectionSchema).optional(),
});

export const submitEmploymentSchema = z.object({
  employee: employeeSchema,
  employmentDetails: employmentDetailsSchema,
  salaryInfo: salaryInfoSchema.optional(),
  recruiter: recruiterSchema.optional(),
});

export type SubmitEmploymentInput = z.infer<typeof submitEmploymentSchema>;
