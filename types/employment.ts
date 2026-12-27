// Types for the employment process

export interface SalaryInfoSection {
  percentage: number;
  responsibilityCode: string;
  operation: string;
  activity: string;
  project: string;
  object: string;
}

export interface SalaryInfo {
  sections: SalaryInfoSection[];
  monthlySalary?: number;
  hourlyWage?: number;
}

export interface Recruiter {
  responsibilityCode: string;
}

export interface Employee {
  personalNumber: string;
  firstName: string;
  lastName: string;
  address: string;
  postalCode: string;
  city: string;
  email: string;
  phone: string;
  recruitmentPath: 'Intern' | 'Extern';
}

export interface EmploymentDetails {
  jobTitle: string;
  employmentType: string;
  limitedEmploymentType?: string;
  substituteFor?: string;
  holidayType?: string;
  holidayPayType?: string;
  attendancePayType?: string;
  startDate: string;
  endDate?: string;
  requiresCriminalRecord: boolean;
  criminalRecordValidUntil?: string;
  collectiveAgreement: string;
  salaryType: string;
  regulations: string;
  fullTimeStandard: string;
  employmentLevel: number;
  employmentPercentage?: number;
  partTimeReason?: string;
  exemptFromOvertimeCompensation?: boolean;
  workTimeTypeCode?: string;
  workingHours?: string;
  partTimeApplication?: boolean;
  adjustmentDueToSicknessBenefit?: boolean;
}

export interface EmploymentForm {
  recruiter: Recruiter;
  employee: Employee;
  employmentDetails: EmploymentDetails;
  salaryInfo: SalaryInfo;
  status: 'draft' | 'pending_signature' | 'completed';
  createdAt: Date;
  updatedAt: Date;
}

export interface DashboardStats {
  ongoing: number;
  pendingSignature: number;
  completed: number;
  cancelled: number;
  total: number;
}
