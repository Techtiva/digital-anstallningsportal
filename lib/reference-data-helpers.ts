/**
 * Helper functions for looking up reference data names from IDs/codes
 */

/** work_time_types.code för "Ingen särskild tidtyp"; används när ingen tidtyp är vald */
export const DEFAULT_WORK_TIME_TYPE_CODE = 'STANDARD';

interface ReferenceItem {
  id: number;
  name: string;
  code?: string;
  displayName?: string;
}

interface ResponsibilityCode {
  id: number;
  code: string;
  displayName: string;
}

interface WorkTimeType {
  code: string;
  name: string;
}

interface RegisterExtractType {
  code: string;
  name: string;
}

interface SalarySupplementNote {
  code: string;
  name: string;
}

export function getResponsibilityCodeName(
  responsibilityCodes: ResponsibilityCode[],
  codeValue: string | number
): string {
  const match =
    responsibilityCodes.find((c) => c.code === String(codeValue)) ??
    responsibilityCodes.find((c) => c.id === Number(codeValue));
  return match?.displayName ?? String(codeValue);
}

export function getPositionName(
  positions: ReferenceItem[],
  value: string | number
): string {
  const match =
    positions.find((p) => p.name === String(value)) ??
    positions.find((p) => p.id === Number(value));
  return match?.name ?? String(value);
}

export function getEmploymentTypeName(
  employmentTypes: ReferenceItem[],
  id: string | number
): string {
  const type = employmentTypes.find((t) => t.id === Number(id));
  return type?.name ?? String(id);
}

export function getTemporaryTypeName(
  temporaryTypes: ReferenceItem[],
  id: string | number
): string {
  const type = temporaryTypes.find((t) => t.id === Number(id));
  return type?.name ?? String(id);
}

export function getCollectiveAgreementName(
  collectiveAgreements: ReferenceItem[],
  id: string | number
): string {
  const agreement = collectiveAgreements.find((a) => a.id === Number(id));
  return agreement?.name ?? String(id);
}

export function getSalaryTypeName(
  salaryTypes: ReferenceItem[],
  id: string | number
): string {
  const type = salaryTypes.find((t) => t.id === Number(id));
  return type?.name ?? String(id);
}

export function getRegulationName(
  regulations: ReferenceItem[],
  id: string | number
): string {
  const regulation = regulations.find((r) => r.id === Number(id));
  return regulation?.name ?? String(id);
}

export function getFulltimeStandardName(
  fulltimeStandards: ReferenceItem[],
  id: string | number
): string {
  const standard = fulltimeStandards.find((s) => s.id === Number(id));
  return standard?.name ?? String(id);
}

export function getLeaveSalaryOptionName(
  leaveSalaryOptions: ReferenceItem[],
  id: string | number
): string {
  const option = leaveSalaryOptions.find((o) => o.id === Number(id));
  return option?.name ?? String(id);
}

export function getWorkTimeTypeName(
  workTimeTypes: WorkTimeType[],
  code: string
): string {
  const type = workTimeTypes.find((t) => t.code === code);
  return type?.name ?? code;
}

export function getRegisterExtractTypeName(
  registerExtractTypes: RegisterExtractType[],
  code: string
): string {
  const type = registerExtractTypes.find((t) => t.code === code);
  return type?.name ?? code;
}

export function getSalarySupplementNoteName(
  salarySupplementNotes: SalarySupplementNote[],
  code: string
): string {
  const note = salarySupplementNotes.find((n) => n.code === code);
  return note?.name ?? code;
}
