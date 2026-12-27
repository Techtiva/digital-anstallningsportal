import type { ApiHistoryItem, TimelineEvent, TimelineEventStatus } from '@/types/case-detail';
import type { CaseStatus, StatusConfig, ApiEmploymentCase, EmploymentCase } from '@/types/cases';
import { formatDate } from './format-date';

/**
 * Map of status to configuration
 */
export const statusConfigMap: Record<CaseStatus, StatusConfig> = {
  draft: { label: 'Utkast', color: 'default' },
  pending: { label: 'Pågående', color: 'warning' },
  approved: { label: 'Godkänd', color: 'success' },
  rejected: { label: 'Avbrutet', color: 'error' },
  completed: { label: 'Avslutat', color: 'success' },
};

/**
 * Map API status to frontend status
 */
export const apiStatusToFrontendStatus: Record<string, CaseStatus> = {
  Pågående: 'pending',
  Pausat: 'draft',
  Utkast: 'draft',
  Avslutat: 'completed',
  Avbrutet: 'rejected',
  Godkänd: 'approved',
  Klar: 'completed',
};

/**
 * Helper function to map API case to frontend format
 */
export function mapApiCaseToFrontend(apiCase: ApiEmploymentCase): EmploymentCase {
  return {
    id: apiCase.id,
    employeeName: apiCase.employee_name,
    personalNumber: apiCase.employee_personal_number,
    jobTitle: apiCase.employment_title,
    department: apiCase.department ?? '—',
    status: apiStatusToFrontendStatus[apiCase.status] ?? 'pending',
    createdAt: formatDate(apiCase.created_at),
    updatedAt: formatDate(apiCase.updated_at),
    recruiter: apiCase.creator_name ?? 'Okänd',
  };
}

/**
 * Action translations (Swedish)
 */
export const actionTranslations: Record<string, string> = {
  created: 'Skapad',
  updated: 'Uppdaterad',
  status_changed: 'Status ändrad',
  delegated: 'Delegerad',
  deleted: 'Borttagen',
  exported: 'Exporterad som PDF',
  approved: 'Godkänd',
  rejected: 'Avvisad',
  signed: 'Signerad',
  employee_signed: 'Signerad av arbetstagaren',
  second_manager_set: 'Andra chef tillagd',
  second_manager_removed: 'Andra chef borttagen',
  awaiting_signature: 'Väntar på signering',
  pending: 'Pågående',
};

/**
 * Helper function to translate actions
 */
export function translateAction(action: string): string {
  return actionTranslations[action] || action;
}

/**
 * Helper function to split full name into first and last name
 */
export function splitName(fullName?: string): { firstName: string; lastName: string } {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

/**
 * Helper function to map timeline from API history
 */
export function mapTimeline(
  history: ApiHistoryItem[] | undefined,
  createdFallback: string
): TimelineEvent[] {
  return (history ?? []).map((h) => {
    let status: TimelineEventStatus;

    if (h.action === 'created') {
      status = 'pending';
    } else if (h.action === 'status_changed') {
      status = 'awaiting_signature';
    } else if (h.action === 'signed') {
      status = 'completed';
    } else if (h.action === 'awaiting_signature' || h.action === 'pending') {
      status = 'awaiting_signature';
    } else {
      status = 'completed';
    }

    return {
      date: h.created_at ?? h.createdAt ?? createdFallback,
      action: translateAction(h.action),
      user: h.user_name ?? h.user_id,
      isPending: h.action === 'awaiting_signature' || h.action === 'pending',
      status,
    };
  });
}
