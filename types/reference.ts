// ============================================================================
// REFERENCE DATA TYPES
// ============================================================================
// Type definitions for reference/lookup data used in employment forms
// ============================================================================

/**
 * Base reference item with ID and name
 */
export interface ReferenceItem {
  id: number;
  name: string;
  code?: string;
  description?: string;
}

/**
 * Responsibility code with detailed accounting information
 */
export interface ResponsibilityCode extends ReferenceItem {
  code: string;
  operation?: string;
  activity?: string;
  project?: string;
  object?: string;
  counterpart?: string;
  displayName: string; // Combined code + description for display
}

/**
 * Position/title with qualifications
 */
export interface Position extends ReferenceItem {
  positionCode?: string;
  aidCode?: string;
  qualifications?: string;
}

/**
 * Employment type (Tillsvidare/Visstid)
 */
export interface EmploymentType extends ReferenceItem {}

/**
 * Temporary employment type (Vikariat, Provanställning, etc.)
 */
export interface TemporaryEmploymentType extends ReferenceItem {}

/**
 * Collective agreement (Kollektivavtal)
 */
export interface CollectiveAgreement extends ReferenceItem {}

/**
 * Salary type (Månadslön, Timlön, etc.)
 */
export interface SalaryType extends ReferenceItem {}

/**
 * Full-time standard with hours per week
 */
export interface FulltimeStandard extends ReferenceItem {
  hoursPerWeek?: number;
}

/**
 * Leave salary option (Semester, Ferie, etc.)
 */
export interface LeaveSalaryOption extends ReferenceItem {}

/**
 * Regulation (Regelverk)
 */
export interface Regulation extends ReferenceItem {}

/**
 * Recruitment channel (Rekryteringsväg)
 */
export interface RecruitmentChannel extends ReferenceItem {}

// ============================================================================
// API RESPONSE TYPES
// ============================================================================

export interface ResponsibilityCodesResponse {
  responsibilityCodes: ResponsibilityCode[];
}

export interface PositionsResponse {
  positions: Position[];
}

export interface EmploymentTypesResponse {
  employmentTypes: EmploymentType[];
}

export interface TemporaryEmploymentTypesResponse {
  temporaryEmploymentTypes: TemporaryEmploymentType[];
}

export interface CollectiveAgreementsResponse {
  collectiveAgreements: CollectiveAgreement[];
}

export interface SalaryTypesResponse {
  salaryTypes: SalaryType[];
}

export interface FulltimeStandardsResponse {
  fulltimeStandards: FulltimeStandard[];
}

export interface LeaveSalaryOptionsResponse {
  leaveSalaryOptions: LeaveSalaryOption[];
}

export interface RegulationsResponse {
  regulations: Regulation[];
}

export interface RecruitmentChannelsResponse {
  recruitmentChannels: RecruitmentChannel[];
}
