import type { CaseDetailResponse } from '@/types/case-detail';
import type { ApiEmploymentCase } from '@/types/cases';

export interface ApiResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export async function fetchCase(caseId: string): Promise<ApiResult<CaseDetailResponse>> {
  try {
    const response = await fetch(`/api/cases/${caseId}`, { cache: 'no-store' });
    if (!response.ok) {
      return { success: false, error: 'Kunde inte hämta ärendet' };
    }
    const data = await response.json();
    return { success: true, data };
  } catch (error) {
    console.error('Error fetching case:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Ett fel uppstod' };
  }
}

export async function deleteCase(caseId: string): Promise<ApiResult<{ message: string }>> {
  try {
    const response = await fetch(`/api/cases/${caseId}`, { method: 'DELETE' });
    if (!response.ok) {
      const data = await response.json();
      return { success: false, error: data.error ?? 'Kunde inte ta bort ärende' };
    }
    const data = await response.json();
    return { success: true, data };
  } catch (error) {
    console.error('Error deleting case:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Ett fel uppstod vid borttagning av ärende',
    };
  }
}

export async function fetchCases(): Promise<ApiResult<{ cases: ApiEmploymentCase[] }>> {
  try {
    const response = await fetch('/api/cases');
    if (!response.ok) {
      if (response.status === 401) {
        return { success: false, error: 'Unauthorized' };
      }
      return { success: false, error: 'Kunde inte hämta ärenden' };
    }
    const data = await response.json();
    return { success: true, data };
  } catch (error) {
    console.error('Error fetching cases:', error);
    return {
      success: false,
      error: 'Ett fel uppstod vid hämtning av ärenden. Försök igen senare.',
    };
  }
}
