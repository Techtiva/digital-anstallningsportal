import type { UserSettings } from '@/types/settings';

interface ApiResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}


/* eslint-disable @typescript-eslint/naming-convention -- fältnamnen följer API:t */
interface ApiSettings {
  notifications_system: boolean;
  notifications_email: boolean;
  notification_email: string | null;
  theme: string | null;
}
/* eslint-enable @typescript-eslint/naming-convention */

export async function fetchSettings(
  userEmail: string | null | undefined
): Promise<ApiResult<UserSettings>> {
  try {
    const response = await fetch('/api/settings');

    if (!response.ok) {
      if (response.status === 401) {
        return { success: false, error: 'unauthorized' };
      }
      return { success: false, error: 'Kunde inte hämta inställningar' };
    }

    const data = await response.json();
    const apiSettings: ApiSettings = data.settings;

    const settings: UserSettings = {
      notifications: {
        system: apiSettings.notifications_system,
        email: apiSettings.notifications_email,
        sms: false,
        newEmployment: true,
        pendingSignature: true,
        completed: true,
        reminders: true,
      },
      emailAddress: apiSettings.notification_email ?? userEmail ?? '',
      theme: apiSettings.theme ?? 'light',
    };

    return { success: true, data: settings };
  } catch (err) {
    console.error('Error fetching settings:', err);
    return { success: false, error: 'Ett fel uppstod vid hämtning av inställningar' };
  }
}

export async function saveSettings(settings: UserSettings): Promise<ApiResult<void>> {
  try {
    /* eslint-disable @typescript-eslint/naming-convention -- fältnamnen följer API:t */
    const apiData = {
      notifications_system: settings.notifications.system,
      notifications_email: settings.notifications.email,
      notifications_sms: false,
      notification_email: settings.emailAddress,
      theme: settings.theme,
    };
    /* eslint-enable @typescript-eslint/naming-convention */

    const response = await fetch('/api/settings', {
      method: 'PUT',
      // eslint-disable-next-line @typescript-eslint/naming-convention
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(apiData),
    });

    if (!response.ok) {
      const data = await response.json();
      return { success: false, error: data.error ?? 'Kunde inte spara inställningar' };
    }

    return { success: true };
  } catch (err) {
    console.error('Error saving settings:', err);
    const errorMessage =
      err instanceof Error ? err.message : 'Ett fel uppstod vid sparande av inställningar';
    return { success: false, error: errorMessage };
  }
}

export type ThemeMode = 'light' | 'dark' | 'system';

export const isThemeMode = (value: unknown): value is ThemeMode =>
  value === 'light' || value === 'dark' || value === 'system';

/** Returns the user's saved theme, or null if none is saved or it can't be fetched. */
export async function fetchThemePreference(): Promise<ThemeMode | null> {
  try {
    const response = await fetch('/api/settings');
    if (!response.ok) return null;
    const data = await response.json();
    const theme = (data.settings as ApiSettings | undefined)?.theme;
    return isThemeMode(theme) ? theme : null;
  } catch {
    return null;
  }
}

/** Saves only the theme, so a theme change takes effect without the rest of the form. */
export async function saveThemePreference(theme: ThemeMode): Promise<ApiResult<void>> {
  try {
    const response = await fetch('/api/settings', {
      method: 'PUT',
      // eslint-disable-next-line @typescript-eslint/naming-convention
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme }),
    });
    if (!response.ok) {
      const data = await response.json();
      return { success: false, error: data.error ?? 'Kunde inte spara tema' };
    }
    return { success: true };
  } catch {
    return { success: false, error: 'Ett fel uppstod vid sparande av tema' };
  }
}
