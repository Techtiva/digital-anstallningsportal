// Notification types for the application

/**
 * Notification types that can be sent to users
 */
export enum NotificationType {
  CASE_CREATED = 'CASE_CREATED',
  CASE_UPDATED = 'CASE_UPDATED',
  CASE_SIGNED = 'CASE_SIGNED',
  CASE_DELETED = 'CASE_DELETED',
  CASE_CREATED_BY_ADMIN = 'CASE_CREATED_BY_ADMIN',
  CASE_ASSIGNED = 'CASE_ASSIGNED',
  CASE_COMMENT_ADDED = 'CASE_COMMENT_ADDED',
  CASE_STATUS_CHANGED = 'CASE_STATUS_CHANGED',
}

/**
 * Core notification data structure from database
 */
export interface Notification {
  id: number;
  case_id: number | null;
  case_number: string | null;
  type: NotificationType | string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  read_at: string | null;
}

/**
 * Notification with additional user information
 */
export interface NotificationWithUser extends Notification {
  user_id: string;
}

/**
 * API response for fetching notifications
 */
export interface NotificationsResponse {
  notifications: Notification[];
  unreadCount: number;
}

/**
 * API response for single notification operations
 */
export interface NotificationActionResponse {
  success: boolean;
  message: string;
}

/**
 * Query parameters for fetching notifications
 */
export interface NotificationQueryParams {
  unreadOnly?: boolean;
  limit?: number;
  offset?: number;
}

/**
 * Hook options for useNotifications
 */
export interface UseNotificationsOptions {
  unreadOnly?: boolean;
  autoRefresh?: boolean;
  refreshInterval?: number;
}

/**
 * Return type for useNotifications hook
 */
export interface UseNotificationsReturn {
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  markAsRead: (notificationId: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (notificationId: number) => Promise<void>;
}

/**
 * Database row structure for notifications
 */
export interface NotificationRow {
  id: number;
  user_id: string;
  case_id: number | null;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: Date;
  read_at: Date | null;
}

/**
 * Create notification payload
 */
export interface CreateNotificationPayload {
  user_id: string;
  case_id?: number;
  type: NotificationType;
  title: string;
  message: string;
}
