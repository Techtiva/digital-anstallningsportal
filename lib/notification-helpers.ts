import { formatDistanceToNow } from 'date-fns';
import { sv } from 'date-fns/locale';

export function getNotificationIcon(type: string): string {
  switch (type) {
    case 'CASE_CREATED':
      return '📝';
    case 'CASE_UPDATED':
      return '✏️';
    case 'CASE_SIGNED':
      return '✅';
    case 'CASE_DELETED':
      return '🗑️';
    case 'CASE_CREATED_BY_ADMIN':
      return '👤';
    case 'CASE_ASSIGNED':
      return '📌';
    case 'CASE_COMMENT_ADDED':
      return '💬';
    case 'CASE_STATUS_CHANGED':
      return '🔄';
    default:
      return '📬';
  }
}

export function getNotificationTypeLabel(type: string): string {
  switch (type) {
    case 'CASE_CREATED':
      return 'Ärende skapat';
    case 'CASE_UPDATED':
      return 'Ärende uppdaterat';
    case 'CASE_SIGNED':
      return 'Ärende signerat';
    case 'CASE_DELETED':
      return 'Ärende borttaget';
    case 'CASE_CREATED_BY_ADMIN':
      return 'Skapat av admin';
    case 'CASE_ASSIGNED':
      return 'Ärende tilldelat';
    case 'CASE_COMMENT_ADDED':
      return 'Ny kommentar';
    case 'CASE_STATUS_CHANGED':
      return 'Status ändrad';
    default:
      return type;
  }
}

export function formatTimestamp(timestamp: string): string {
  try {
    return formatDistanceToNow(new Date(timestamp), {
      addSuffix: true,
      locale: sv,
    });
  } catch {
    return timestamp;
  }
}
