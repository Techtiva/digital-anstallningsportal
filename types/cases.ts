// Employment Cases types

/**
 * Case status types
 */
export type CaseStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'completed';

/**
 * API case status (Swedish from database)
 */
export type ApiCaseStatus =
  | 'Pågående'
  | 'Pausat'
  | 'Utkast'
  | 'Avslutat'
  | 'Avbrutet'
  | 'Godkänd'
  | 'Avvisad'
  | 'Klar';

/**
 * Employment type (literal values)
 */
export type EmploymentTypeLiteral = 'Tillsvidare' | 'Tidsbegränsad';

/**
 * Frontend employment case structure (for display in tables/lists)
 */
export interface EmploymentCase {
  id: string;
  employeeName: string;
  personalNumber: string;
  jobTitle: string;
  department: string;
  status: CaseStatus;
  createdAt: string;
  updatedAt: string;
  recruiter: string;
}

/**
 * API employment case structure (from database)
 */
export interface ApiEmploymentCase {
  id: string;
  created_by: string;
  assigned_to: string | null;
  status: ApiCaseStatus;
  manager_userid: string;

  employee_id?: number;
  employee_name: string;
  employee_personal_number: string;
  employee_email: string | null;
  employee_phone: string | null;
  employee_address: string | null;

  employment_detail_id?: number;
  employment_title: string;
  employment_type: EmploymentTypeLiteral;
  employment_subtype: string | null;
  start_date: string;
  end_date: string | null;
  work_percentage: number;
  workplace: string | null;
  department: string | null;

  salary_type: string | null;
  salary_amount: number | null;
  hourly_salary?: number | null;
  collective_agreement: string | null;
  regulation_name?: string | null;
  recruitment_path?: string | null;
  leave_salary_option_name?: string | null;
  working_hours?: string | null;
  fulltime_standard_name?: string | null;
  secondary_occupation?: boolean;
  secondary_occupation_description?: string | null;
  repeated_temporary_employment?: boolean;
  criminal_record_required?: boolean;
  criminal_record_valid_until?: string | null;
  work_time_type_name?: string | null;
  overtime_exemption?: boolean;
  part_time_application?: boolean;
  adjustment_due_to_sickness_benefit?: boolean;

  recruiter_name: string | null;
  recruiter_email: string | null;
  recruiter_phone: string | null;
  responsibility_code: string | null;
  responsibility_department: string | null;

  created_at: string;
  updated_at: string;
  submitted_at: string | null;

  // Joined data
  creator_name?: string;
  assigned_to_name?: string;
  accounting_rows_count?: number;
  case_number?: string;
}

/**
 * Case history entry
 */
export interface CaseHistoryEntry {
  id: number;
  case_id: string;
  user_id: string;
  action: string;
  old_value: string | null;
  new_value: string | null;
  field_name: string | null;
  notes: string | null;
  created_at: string;
  user_name?: string;
}

/**
 * Case delegation
 */
export interface CaseDelegation {
  id: number;
  case_id: string;
  delegated_by: string;
  delegated_to: string;
  message: string | null;
  delegated_at: string;
  revoked_at: string | null;
  delegated_by_name?: string;
  delegated_to_name?: string;
}

/**
 * API response for fetching cases
 */
export interface CasesResponse {
  cases: ApiEmploymentCase[];
  total: number;
}

/**
 * API response for single case operations
 */
export interface CaseActionResponse {
  success: boolean;
  message: string;
  case?: ApiEmploymentCase;
  caseId?: string;
}

/**
 * Create case payload
 */
export interface CreateCasePayload {
  employee_name: string;
  employee_personal_number: string;
  employee_email?: string;
  employee_phone?: string;
  employee_address?: string;

  employment_title: string;
  employment_type: EmploymentTypeLiteral;
  employment_subtype?: string;
  start_date: string;
  end_date?: string;
  work_percentage: number;
  workplace?: string;
  department?: string;

  salary_type?: string;
  salary_amount?: number;
  hourly_salary?: number;
  collective_agreement?: string;

  recruiter_name?: string;
  recruiter_email?: string;
  recruiter_phone?: string;
  responsibility_code?: string;
  responsibility_department?: string;
}

/**
 * Update case payload
 */
export interface UpdateCasePayload extends Partial<CreateCasePayload> {
  id: string;
  status?: ApiCaseStatus;
}

/**
 * Case filter options
 */
export interface CaseFilterOptions {
  status?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
}

/**
 * Status configuration for UI display
 */
export interface StatusConfig {
  label: string;
  color: 'default' | 'primary' | 'secondary' | 'error' | 'warning' | 'info' | 'success';
}

