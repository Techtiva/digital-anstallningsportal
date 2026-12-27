// Settings types

/**
 * Database user settings (from database table)
 */
export interface DbUserSettings {
  id: number;
  user_id: string;
  notifications_system: boolean;
  notifications_email: boolean;
  notifications_sms: boolean;
  notification_email: string | null;
  notification_phone: string | null;
  language: string;
  theme: string;
  created_at: string;
  updated_at: string;
}

/**
 * Notification settings configuration (frontend)
 */
export interface NotificationSettings {
  system: boolean;
  email: boolean;
  sms: boolean;
  newEmployment: boolean;
  pendingSignature: boolean;
  completed: boolean;
  reminders: boolean;
}

/**
 * User settings (frontend)
 */
export interface UserSettings {
  notifications: NotificationSettings;
  emailAddress: string;
  theme: string;
}

/**
 * API response for getting user settings
 */
export interface SettingsResponse {
  success: boolean;
  settings?: DbUserSettings;
  error?: string;
}

/**
 * API request for updating user settings (database format)
 */
export interface UpdateSettingsRequest {
  notifications_system?: boolean;
  notifications_email?: boolean;
  notifications_sms?: boolean;
  notification_email?: string;
  notification_phone?: string;
  language?: string;
  theme?: string;
}

/**
 * API response for updating user settings
 */
export interface UpdateSettingsResponse {
  success: boolean;
  message?: string;
  settings?: DbUserSettings;
  error?: string;
}

/**
 * Default notification settings
 */
export const defaultNotificationSettings: NotificationSettings = {
  system: true,
  email: true,
  sms: false,
  newEmployment: true,
  pendingSignature: true,
  completed: true,
  reminders: true,
};

/**
 * Default user settings
 */
export const defaultUserSettings: UserSettings = {
  notifications: defaultNotificationSettings,
  emailAddress: '',
  theme: 'system',
};
