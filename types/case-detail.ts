// Case Detail View types

import type { CaseStatus , ApiEmploymentCase } from './cases';

/**
 * Timeline event status
 */
export type TimelineEventStatus = 'draft' | 'pending' | 'awaiting_signature' | 'completed';

/**
 * Timeline event
 */
export interface TimelineEvent {
  date: string;
  action: string;
  user: string;
  isPending: boolean;
  status: TimelineEventStatus;
}

/**
 * Signature type
 */
export type SignatureType = 'manager' | 'employee';

/**
 * Case signature
 */
export interface Signature {
  id: number;
  user_id: string;
  signature_type: SignatureType;
  signed_at: string;
  user_name: string;
  /** 'bankid' eller 'legacy' (signerat före BankID, utan e-legitimation) */
  signing_method?: string;
  /** ÅÅÅÅMMDD-XXXX, bara för BankID-signaturer */
  personal_number_masked?: string | null;
}

/**
 * Employee information for UI display
 */
export interface UiEmployee {
  firstName: string;
  lastName: string;
  personalNumber: string;
  email: string;
  phone: string;
  address: string;
}

/**
 * Employment details for UI display
 */
export interface UiEmploymentDetails {
  jobTitle: string;
  department: string;
  employmentType: string;
  employmentSubtype: string;
  startDate: string;
  endDate: string;
  employmentLevel: number;
  workplace: string;
  collectiveAgreement: string;
  regulation: string;
  recruitmentChannel: string;
  leaveSalaryOption: string;
  workingHours: string;
  fullTimeStandard: string;
  secondaryOccupation: boolean;
  secondaryOccupationDescription: string;
  repeatedTemporaryEmployment: boolean;
  criminalRecordRequired: boolean;
  criminalRecordValidUntil: string;
  workingTimeCondition: string;
  overtimeExemption: boolean;
  partTimeApplication: boolean;
  adjustmentDueToSicknessBenefit: boolean;
}

/**
 * Recruiter information for UI display
 */
export interface UiRecruiter {
  name: string;
  email: string;
  phone: string;
  responsibilityCode: string;
  responsibilityDepartment: string;
}

/**
 * Salary section (accounting row)
 */
export interface SalarySection {
  percentage?: number;
  responsibility_code?: string;
  responsibilityCode?: string;
  operation?: string;
  activity?: string;
  project?: string;
  object?: string;
}

/**
 * Salary information for UI display
 */
export interface UiSalaryInfo {
  salaryType: string;
  monthlySalary: number;
  hourlySalary: number;
  accountingRowsCount: number;
  sections: SalarySection[];
}

/**
 * Database model for register extract
 */
export interface DbRegisterExtract {
  id: number;
  employment_detail_id: number;
  extract_type: string;
  extract_number: string;
  extract_date: string;
  notes: string | null;
  created_at: string;
}

/**
 * UI model for register extract (from API)
 */
export interface RegisterExtract {
  type_name?: string;
  issued_date: string;
  valid_until?: string;
  notes?: string;
}

/**
 * Database model for salary supplement
 */
export interface DbSalarySupplement {
  id: number;
  employment_detail_id: number;
  supplement_type: string;
  amount: number;
  percentage: number | null;
  description: string | null;
  created_at: string;
}

/**
 * UI model for salary supplement (from API)
 */
export interface SalarySupplement {
  supplement_name?: string;
  amount: number;
  valid_from: string;
  valid_until?: string;
  notes?: string;
}

/**
 * Complete case data for UI display
 */
export interface UiCase {
  id: string;
  status: CaseStatus;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  employee: UiEmployee;
  employmentDetails: UiEmploymentDetails;
  recruiter: UiRecruiter;
  salaryInfo: UiSalaryInfo;
  registerExtracts: RegisterExtract[];
  salarySupplements: SalarySupplement[];
  signatures: Signature[];
  timeline: TimelineEvent[];
}

/**
 * API history item
 */
export interface ApiHistoryItem {
  id: number;
  case_id: number;
  user_id: string;
  action: string;
  created_at?: string;
  createdAt?: string;
  user_name?: string;
}


/**
 * API response for case detail
 */
export interface CaseDetailResponse {
  case: ApiEmploymentCase;
  history?: ApiHistoryItem[];
  accountingRows?: SalarySection[];
  registerExtracts?: RegisterExtract[];
  salarySupplements?: SalarySupplement[];
  signatures?: Signature[];
}

