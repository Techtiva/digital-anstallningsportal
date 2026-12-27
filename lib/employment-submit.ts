import type { EmploymentForm } from '@/types/employment';

export interface SubmitResult {
  success: boolean;
  caseNumber?: string;
  error?: string;
}

export async function submitEmployment(formData: EmploymentForm): Promise<SubmitResult> {
  try {
    const response = await fetch('/api/employment/submit', {
      method: 'POST',
      headers: {
        // eslint-disable-next-line @typescript-eslint/naming-convention
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(formData),
    });

    if (!response.ok) {
      const errorData = await response.json();
      return {
        success: false,
        error: errorData.error ?? 'Kunde inte skicka in ärendet',
      };
    }

    const data = await response.json();
    return {
      success: true,
      caseNumber: data.caseNumber ?? '',
    };
  } catch (error) {
    console.error('Error submitting employment case:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Ett fel uppstod vid inskickning',
    };
  }
}
