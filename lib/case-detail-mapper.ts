import { splitName, mapTimeline, apiStatusToFrontendStatus } from '@/lib/case-helpers';
import type {
  SalarySection,
  UiCase,
  Signature,
  ApiHistoryItem,
  RegisterExtract,
  SalarySupplement,
} from '@/types/case-detail';
import type { ApiEmploymentCase } from '@/types/cases';

export function mapApiToUi(
  api: ApiEmploymentCase,
  history: ApiHistoryItem[] | undefined,
  accountingRows?: SalarySection[],
  registerExtracts?: RegisterExtract[],
  salarySupplements?: SalarySupplement[],
  signatures?: Signature[]
): UiCase {
  const { firstName, lastName } = splitName(api.employee_name);

  return {
    id: String(api.id),
    status: apiStatusToFrontendStatus[api.status] ?? 'pending',
    createdAt: api.created_at,
    updatedAt: api.updated_at,
    createdBy: api.created_by,
    employee: {
      firstName,
      lastName,
      personalNumber: api.employee_personal_number ?? '',
      email: api.employee_email ?? '',
      phone: api.employee_phone ?? '',
      address: api.employee_address ?? '',
    },
    employmentDetails: {
      jobTitle: api.employment_title ?? '',
      department: api.responsibility_department ?? api.department ?? '',
      employmentType: api.employment_type ?? '',
      employmentSubtype: api.employment_subtype ?? '',
      startDate: api.start_date ?? api.created_at,
      endDate: api.end_date ?? '',
      employmentLevel: api.work_percentage ?? 100,
      workplace: api.workplace ?? '',
      collectiveAgreement: api.collective_agreement ?? '',
      regulation: api.regulation_name ?? '',
      recruitmentChannel: api.recruitment_path ?? '',
      leaveSalaryOption: api.leave_salary_option_name ?? '',
      workingHours: api.working_hours ?? '',
      fullTimeStandard: api.fulltime_standard_name ?? '',
      secondaryOccupation: api.secondary_occupation ?? false,
      secondaryOccupationDescription: api.secondary_occupation_description ?? '',
      repeatedTemporaryEmployment: api.repeated_temporary_employment ?? false,
      criminalRecordRequired: Boolean(api.criminal_record_required),
      criminalRecordValidUntil: api.criminal_record_valid_until ?? '',
      workingTimeCondition: api.work_time_type_name ?? '',
      overtimeExemption: Boolean(api.overtime_exemption),
      partTimeApplication: Boolean(api.part_time_application),
      adjustmentDueToSicknessBenefit: Boolean(api.adjustment_due_to_sickness_benefit),
    },
    recruiter: {
      name: api.recruiter_name ?? '',
      email: api.recruiter_email ?? '',
      phone: api.recruiter_phone ?? '',
      responsibilityCode: api.responsibility_code ?? '',
      responsibilityDepartment: api.responsibility_department ?? '',
    },
    salaryInfo: {
      salaryType: api.salary_type ?? '',
      monthlySalary: api.salary_amount ?? 0,
      hourlySalary: api.hourly_salary ?? 0,
      accountingRowsCount: api.accounting_rows_count ?? 0,
      sections: accountingRows ?? [],
    },
    registerExtracts: registerExtracts ?? [],
    salarySupplements: salarySupplements ?? [],
    signatures: signatures ?? [],
    timeline: mapTimeline(history, api.created_at),
  };
}
