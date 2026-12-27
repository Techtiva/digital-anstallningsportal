// Employment New Flow types

/**
 * Register extract for employee (form data)
 */
export interface EmployeeRegisterExtract {
  extractTypeCode: string;
  issuedDate: string | null;
  validUntil: string | null;
  notes: string | null;
}

/**
 * Salary supplement (form data)
 */
export interface EmploymentSalarySupplement {
  supplementNoteCode: string;
  amount: number | string;
  validFrom: string | null;
  validUntil: string | null;
  notes: string | null;
}

/**
 * Accounting row / salary section
 */
export interface AccountingRow {
  responsibilityCode: string;
  operation: string;
  activity: string;
  project: string;
  object: string;
  counterpart?: string;
  percentage: number;
  validFrom?: string | null;
  validTo?: string | null;
  description?: string | null;
}

/**
 * Employee data for new employment
 */
export interface NewEmploymentEmployee {
  personalNumber: string;
  firstName: string;
  lastName: string;
  address: string;
  postalCode: string;
  city: string;
  email: string;
  phone: string;
  recruitmentPath: string;
  registerExtracts?: EmployeeRegisterExtract[];
}

/**
 * Employment details for new employment
 */
export interface NewEmploymentDetails {
  jobTitle: string;
  position?: string;
  department?: string;
  employmentType: string;
  temporaryEmploymentType?: string;
  limitedEmploymentType?: string;
  startDate: string;
  endDate?: string | undefined;
  employmentLevel: number;
  employmentPercentage?: number;
  workplace: string;
  collectiveAgreement: string;
  regulations: string;
  regulation?: string;
  salaryType: string;
  holidayType?: string;
  leaveSalaryOption?: string;
  workingHours: string;
  fullTimeStandard: string;
  fulltimeStandard?: string;
  secondaryOccupation: boolean;
  secondaryOccupationDescription?: string | null;
  repeatedTemporaryEmployment: boolean;
  requiresCriminalRecord: boolean | string;
  criminalRecordRequired?: boolean;
  criminalRecordValidUntil?: string | null;
  exemptFromOvertimeCompensation: boolean | string;
  overtimeExemption?: boolean;
  workTimeTypeCode?: string;
  workTimeType?: string;
  partTimeApplication: boolean | string;
  adjustmentDueToSicknessBenefit: boolean | string;
  manager?: string | null;
  notes?: string | null;
  salarySupplements?: EmploymentSalarySupplement[];
}

/**
 * Recruiter information for new employment
 */
export interface NewEmploymentRecruiter {
  responsibilityCode: string;
}

/**
 * Salary information for new employment
 */
export interface NewEmploymentSalaryInfo {
  monthlySalary?: number | null;
  hourlySalary?: number | null;
  hourlyWage?: number | null;
  salaryType?: string;
  sections: AccountingRow[];
}

/**
 * Complete form data for new employment
 */
export interface NewEmploymentFormData {
  employee: NewEmploymentEmployee;
  employmentDetails: NewEmploymentDetails;
  recruiter: NewEmploymentRecruiter;
  salaryInfo: NewEmploymentSalaryInfo;
}

/**
 * API request for submitting new employment
 */
export interface SubmitEmploymentRequest {
  employee: NewEmploymentEmployee;
  employmentDetails: NewEmploymentDetails;
  recruiter: NewEmploymentRecruiter;
  salaryInfo: NewEmploymentSalaryInfo;
}

/**
 * API response for submitting new employment
 */
export interface SubmitEmploymentResponse {
  success: boolean;
  message?: string;
  caseId?: number;
  caseNumber?: string;
  error?: string;
}

/**
 * API request for saving draft
 */
export interface SaveDraftRequest {
  draftId?: number | null;
  formData: Partial<NewEmploymentFormData>;
}

/**
 * API response for saving draft
 */
export interface SaveDraftResponse {
  success: boolean;
  message?: string;
  caseId?: number;
  caseNumber?: string;
  error?: string;
}

/**
 * API response for loading draft
 */
export interface LoadDraftResponse {
  success: boolean;
  formData?: NewEmploymentFormData;
  caseId?: number;
  caseNumber?: string;
  error?: string;
}

/**
 * Form step state
 */
export interface FormStepState {
  isValid: boolean;
  isDirty: boolean;
  errors: Record<string, string>;
}

/**
 * Navigation actions
 */
export type NavigationAction = 'next' | 'previous' | 'save' | 'submit';
