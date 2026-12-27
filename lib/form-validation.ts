// Validering av formulärsteg för att förhindra att användare hoppar över steg

export interface FormData {
  recruiter?: {
    responsibilityCode?: string | number;
  };
  employee?: {
    personalNumber?: string;
    firstName?: string;
    lastName?: string;
    address?: string;
    postalCode?: string;
    city?: string;
    email?: string;
    phone?: string;
    recruitmentPath?: string;
  };
  employmentDetails?: {
    jobTitle?: string;
    employmentType?: string;
    startDate?: string;
    holidayType?: string;
    collectiveAgreement?: string;
    salaryType?: string;
    regulations?: string;
    fullTimeStandard?: string;
  };
  salaryInfo?: {
    monthlySalary?: number;
    sections?: {
      percentage?: number;
      responsibilityCode?: string;
      operation?: string;
      activity?: string;
    }[];
  };
}

/**
 * Validerar att steg 1 (Rekryterare) är komplett
 */
export function isStep1Complete(formData: FormData): boolean {
  const code = formData.recruiter?.responsibilityCode;
  if (!code) return false;

  // Hantera både string och number
  const codeStr = typeof code === 'string' ? code.trim() : String(code);
  return codeStr !== '';
}

/**
 * Validerar att steg 2 (Arbetstagare) är komplett
 */
export function isStep2Complete(formData: FormData): boolean {
  const employee = formData.employee;

  return Boolean(employee?.personalNumber &&
    employee.firstName &&
    employee.lastName &&
    employee.address &&
    employee.postalCode &&
    employee.city &&
    employee.email &&
    employee.phone &&
    employee.recruitmentPath);
}

/**
 * Validerar att steg 3 (Anställningsuppgifter) är komplett
 */
export function isStep3Complete(formData: FormData): boolean {
  const details = formData.employmentDetails;

  return Boolean(details?.jobTitle &&
    details.employmentType &&
    details.startDate &&
    details.holidayType &&
    details.collectiveAgreement &&
    details.salaryType &&
    details.regulations &&
    details.fullTimeStandard);
}

/**
 * Validerar att steg 4 (Lön & Kontering) är komplett
 */
export function isStep4Complete(formData: FormData): boolean {
  const salaryInfo = formData.salaryInfo;

  if (!salaryInfo?.monthlySalary || salaryInfo.monthlySalary <= 0) {
    return false;
  }

  const sections = salaryInfo.sections ?? [];

  if (sections.length === 0) {
    return false;
  }

  // Kontrollera att alla konteringsrader har obligatoriska fält
  let totalPercentage = 0;

  for (const section of sections) {
    if (!section.responsibilityCode || !section.operation || !section.activity) {
      return false;
    }
    totalPercentage += Number(section.percentage) ?? 0;
  }

  // Kontrollera att procentsumman är 100%
  return totalPercentage === 100;
}

/**
 * Kontrollerar om användaren har åtkomst till ett specifikt steg
 */
export function canAccessStep(
  step: number,
  formData: FormData
): { canAccess: boolean; redirectTo?: string } {
  switch (step) {
    case 1:
      // Steg 1 är alltid tillgängligt
      return { canAccess: true };

    case 2:
      // För att komma till steg 2 måste steg 1 vara komplett
      if (!isStep1Complete(formData)) {
        return { canAccess: false, redirectTo: 'step1' };
      }
      return { canAccess: true };

    case 3:
      // För att komma till steg 3 måste steg 1 och 2 vara kompletta
      if (!isStep1Complete(formData)) {
        return { canAccess: false, redirectTo: 'step1' };
      }
      if (!isStep2Complete(formData)) {
        return { canAccess: false, redirectTo: 'step2' };
      }
      return { canAccess: true };

    case 4:
      // För att komma till steg 4 måste steg 1, 2 och 3 vara kompletta
      if (!isStep1Complete(formData)) {
        return { canAccess: false, redirectTo: 'step1' };
      }
      if (!isStep2Complete(formData)) {
        return { canAccess: false, redirectTo: 'step2' };
      }
      if (!isStep3Complete(formData)) {
        return { canAccess: false, redirectTo: 'step3' };
      }
      return { canAccess: true };

    case 5: // Review
      // För att komma till granskning måste alla steg vara kompletta
      if (!isStep1Complete(formData)) {
        return { canAccess: false, redirectTo: 'step1' };
      }
      if (!isStep2Complete(formData)) {
        return { canAccess: false, redirectTo: 'step2' };
      }
      if (!isStep3Complete(formData)) {
        return { canAccess: false, redirectTo: 'step3' };
      }
      if (!isStep4Complete(formData)) {
        return { canAccess: false, redirectTo: 'step4' };
      }
      return { canAccess: true };

    default:
      return { canAccess: false, redirectTo: 'step1' };
  }
}
