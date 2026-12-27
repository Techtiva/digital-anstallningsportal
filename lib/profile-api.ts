import { formatDate as formatYmd } from './format-date';

interface ApiResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface ProfileData {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: string;
  roleDescription: string;
  createdAt: string;
}

export async function fetchProfile(): Promise<ApiResult<ProfileData>> {
  try {
    const response = await fetch('/api/profile');

    if (!response.ok) {
      if (response.status === 401) {
        return { success: false, error: 'unauthorized' };
      }
      return { success: false, error: 'Kunde inte hämta profildata' };
    }

    const data = await response.json();
    return { success: true, data: data.profile };
  } catch (err) {
    console.error('Error fetching profile:', err);
    return { success: false, error: 'Ett fel uppstod vid hämtning av profildata' };
  }
}

/** ÅÅÅÅ-MM-DD */
export function formatDate(dateString: string): string {
  return formatYmd(dateString);
}

export function getRolePermissions(role: string): string {
  /* eslint-disable @typescript-eslint/naming-convention -- nycklarna är rollnamn */
  const permissions: Record<string, string> = {
    SystemAdmin: 'Full systemåtkomst - kan hantera alla användare och ärenden',
    HR: 'Full åtkomst till alla ärenden och administration, utom systeminställningar',
    Chef: 'Kan skapa och hantera anställningsärenden samt delegera till administratörer',
    Administrator: 'Kan skapa och hantera anställningsärenden',
    Medarbetare: 'Kan visa och redigera ärenden',
  };
  /* eslint-enable @typescript-eslint/naming-convention */
  return permissions[role] || 'Standardbehörigheter';
}

export function parseFullName(name: string): { firstName: string; lastName: string } {
  const nameParts = name.split(' ');
  return {
    firstName: nameParts[0] || '',
    lastName: nameParts.slice(1).join(' ') || '',
  };
}
