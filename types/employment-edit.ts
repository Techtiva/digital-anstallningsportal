// Employment Edit/Form types

import type { EmploymentForm } from './employment';

/**
 * Form save result
 */
export interface FormSaveResult {
  success: boolean;
  caseId?: string;
  error?: string;
}

/**
 * Form load result
 */
export interface FormLoadResult {
  success: boolean;
  error?: string;
}

/**
 * Employment form context type
 */
export interface EmploymentFormContextType {
  formData: EmploymentForm;
  updateFormData: (data: Partial<EmploymentForm>) => void;
  clearFormData: () => void;
  saveDraft: (dataToSave?: EmploymentForm) => Promise<FormSaveResult>;
  loadDraft: (caseId: string) => Promise<FormLoadResult>;
  loadCase: (caseId: string) => Promise<FormLoadResult>;
  saveCase: (dataToSave?: EmploymentForm) => Promise<FormSaveResult>;
  draftId: string | null;
  caseId: string | null;
  isSaving: boolean;
  isLoading: boolean;
  isEditMode: boolean;
}

/**
 * Form validation error
 */
export interface FormValidationError {
  field: string;
  message: string;
}

/**
 * Form step configuration
 */
export interface FormStepConfig {
  step: number;
  title: string;
  description?: string;
  requiredFields: string[];
  nextStep?: number;
  previousStep?: number;
}

/**
 * All form steps
 */
export const formSteps: FormStepConfig[] = [
  {
    step: 1,
    title: 'Rekryterare',
    description: 'Ange rekryterarens ansvarskod',
    requiredFields: ['recruiter.responsibilityCode'],
    nextStep: 2,
  },
  {
    step: 2,
    title: 'Arbetstagare',
    description: 'Fyll i arbetstagares personuppgifter',
    requiredFields: [
      'employee.personalNumber',
      'employee.firstName',
      'employee.lastName',
      'employee.address',
      'employee.postalCode',
      'employee.city',
      'employee.email',
    ],
    nextStep: 3,
    previousStep: 1,
  },
  {
    step: 3,
    title: 'Anställningsdetaljer',
    description: 'Ange anställningstyp och villkor',
    requiredFields: [
      'employmentDetails.jobTitle',
      'employmentDetails.employmentType',
      'employmentDetails.startDate',
      'employmentDetails.collectiveAgreement',
      'employmentDetails.salaryType',
      'employmentDetails.regulations',
      'employmentDetails.fullTimeStandard',
    ],
    nextStep: 4,
    previousStep: 2,
  },
  {
    step: 4,
    title: 'Löneinformation',
    description: 'Ange lön och konteringar',
    requiredFields: ['salaryInfo.sections'],
    nextStep: undefined,
    previousStep: 3,
  },
];

/**
 * Get step config by step number
 */
export function getStepConfig(step: number): FormStepConfig | undefined {
  return formSteps.find((s) => s.step === step);
}

/**
 * API request for saving case
 */
export interface SaveCaseRequest {
  formData: EmploymentForm;
  caseId?: string;
}

/**
 * API response for saving case
 */
export interface SaveCaseResponse {
  success: boolean;
  caseId?: string;
  error?: string;
  message?: string;
}

/**
 * API response for loading case
 */
export interface LoadCaseResponse {
  success: boolean;
  formData?: EmploymentForm;
  caseId?: string;
  error?: string;
}
