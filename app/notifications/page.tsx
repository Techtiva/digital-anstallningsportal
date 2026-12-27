'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle as CheckCircleIcon } from '@mui/icons-material';
import {
  Box,
  Container,
  Typography,
  Paper,
  List,
  Button,
  CircularProgress,
  ToggleButtonGroup,
  ToggleButton,
  Alert,
  Divider,
  Snackbar,
} from '@mui/material';
import { NotificationItem } from '@/components/notifications';
import { useNotifications } from '@/hooks/useNotifications';
import type { Notification } from '@/types/notifications';

export default function NotificationsPage() {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const router = useRouter();
  const {
    notifications,
    unreadCount,
    loading,
    error,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    refresh,
  } = useNotifications({
    unreadOnly: filter === 'unread',
  });

  const handleFilterChange = (
    _: React.MouseEvent<HTMLElement>,
    newFilter: 'all' | 'unread' | null
  ) => {
    if (newFilter !== null) {
      setFilter(newFilter);
    }
  };

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.is_read) {
      try {
        await markAsRead(notification.id);
      } catch (_error) {
        console.error('Failed to mark notification as read');
      }
    }

    if (notification.case_id) {
      router.push(`/employment/${notification.case_id}`);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAsRead();
      await refresh();
    } catch (_error) {
      console.error('Failed to mark all as read');
    }
  };

  const handleDelete = async (notificationId: number, event: React.MouseEvent) => {
    event.stopPropagation();
    try {
      await deleteNotification(notificationId);
      setSnackbarMessage('Notifieringen har tagits bort');
      setSnackbarOpen(true);
    } catch (_error) {
      console.error('Failed to delete notification');
      setSnackbarMessage('Kunde inte ta bort notifieringen');
      setSnackbarOpen(true);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 6 }}>
      <Container maxWidth="lg">
        <Box
          sx={{
            mb: 4,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 2,
          }}
        >
          <Box>
            <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 600 }}>
              Notifikationer
            </Typography>
            <Typography variant="body1" color="text.secondary">
              {unreadCount > 0
                ? `${unreadCount} olästa notifikationer`
                : 'Inga olästa notifikationer'}
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
            <ToggleButtonGroup value={filter} exclusive onChange={handleFilterChange} size="small">
              <ToggleButton value="all">Alla</ToggleButton>
              <ToggleButton value="unread">Olästa ({unreadCount})</ToggleButton>
            </ToggleButtonGroup>

            {unreadCount > 0 && (
              <Button
                variant="outlined"
                startIcon={<CheckCircleIcon />}
                onClick={handleMarkAllAsRead}
              >
                Markera alla som lästa
              </Button>
            )}
          </Box>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        <Paper elevation={2}>
          {loading && notifications.length === 0 ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          ) : notifications.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 8 }}>
              <Typography variant="h6" color="text.secondary" gutterBottom>
                {filter === 'unread' ? 'Inga olästa notifikationer' : 'Inga notifikationer'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {filter === 'unread'
                  ? 'Du har inga olästa notifikationer just nu'
                  : 'Du har inga notifikationer än'}
              </Typography>
            </Box>
          ) : (
            <List sx={{ p: 0 }}>
              {notifications.map((notification, index) => (
                <Box key={notification.id}>
                  {index > 0 && <Divider />}
                  <NotificationItem
                    notification={notification}
                    onClick={() => handleNotificationClick(notification)}
                    onDelete={(e) => handleDelete(notification.id, e)}
                  />
                </Box>
              ))}
            </List>
          )}
        </Paper>

        <Snackbar
          open={snackbarOpen}
          autoHideDuration={6000}
          onClose={() => setSnackbarOpen(false)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert onClose={() => setSnackbarOpen(false)} severity="success" sx={{ width: '100%' }}>
            {snackbarMessage}
          </Alert>
        </Snackbar>
      </Container>
    </Box>
  );
}
