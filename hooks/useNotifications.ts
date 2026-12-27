import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import type {
  Notification,
  UseNotificationsOptions,
  UseNotificationsReturn,
} from '@/types/notifications';

// Re-export types for convenience
export type { Notification, UseNotificationsOptions, UseNotificationsReturn };

export function useNotifications(options?: UseNotificationsOptions): UseNotificationsReturn {
  const { data: session } = useSession();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchNotifications = useCallback(async () => {
    if (!session) return;

    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (options?.unreadOnly) {
        params.append('unreadOnly', 'true');
      }

      const response = await fetch(`/api/notifications?${params.toString()}`);
      if (!response.ok) {
        throw new Error('Failed to fetch notifications');
      }

      const data = await response.json();
      setNotifications(data.notifications ?? []);
      setUnreadCount(data.unreadCount ?? 0);
    } catch (err) {
      console.error('Error fetching notifications:', err);
      setError('Kunde inte hämta notifikationer');
    } finally {
      setLoading(false);
    }
  }, [session, options?.unreadOnly]);

  const markAsRead = useCallback(async (notificationId: number) => {
    try {
      const response = await fetch(`/api/notifications/${notificationId}/read`, {
        method: 'POST',
      });

      if (!response.ok) {
        throw new Error('Failed to mark notification as read');
      }

      // Uppdatera lokalt state
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === notificationId ? { ...n, is_read: true, read_at: new Date().toISOString() } : n
        )
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Error marking notification as read:', err);
      throw err;
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      const response = await fetch('/api/notifications/mark-all-read', {
        method: 'POST',
      });

      if (!response.ok) {
        throw new Error('Failed to mark all notifications as read');
      }

      // Uppdatera lokalt state
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, is_read: true, read_at: new Date().toISOString() }))
      );
      setUnreadCount(0);
    } catch (err) {
      console.error('Error marking all notifications as read:', err);
      throw err;
    }
  }, []);

  const deleteNotification = useCallback(
    async (notificationId: number) => {
      try {
        const response = await fetch(`/api/notifications/${notificationId}/read`, {
          method: 'DELETE',
        });

        if (!response.ok) {
          throw new Error('Failed to delete notification');
        }

        // Ta bort från lokalt state
        setNotifications((prev) => prev.filter((n) => n.id !== notificationId));

        // Uppdatera unread count om notifikationen var oläst
        const notification = notifications.find((n) => n.id === notificationId);
        if (notification && !notification.is_read) {
          setUnreadCount((prev) => Math.max(0, prev - 1));
        }
      } catch (err) {
        console.error('Error deleting notification:', err);
        throw err;
      }
    },
    [notifications]
  );

  // Initial fetch
  useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications]);

  // Auto-refresh
  useEffect(() => {
    if (!options?.autoRefresh) return;

    const interval = setInterval(
      fetchNotifications,
      options.refreshInterval ?? 30000 // Default 30 seconds
    );

    return () => clearInterval(interval);
  }, [fetchNotifications, options?.autoRefresh, options?.refreshInterval]);

  return {
    notifications,
    unreadCount,
    loading,
    error,
    refresh: fetchNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  };
}
