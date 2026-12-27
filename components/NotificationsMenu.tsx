'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { sv } from 'date-fns/locale';
import {
  Notifications as NotificationsIcon,
  CheckCircle as CheckCircleIcon,
  Circle as CircleIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import {
  Menu,
  MenuItem,
  Box,
  Typography,
  Divider,
  IconButton,
  Badge,
  CircularProgress,
  Button,
  List,
  ListItem,
  ListItemButton,
  Chip,
  Snackbar,
  Alert,
} from '@mui/material';
import { useNotifications } from '@/hooks/useNotifications';
import type { Notification } from '@/types/notifications';

interface NotificationsMenuProps {
  onViewAll?: () => void;
}

export default function NotificationsMenu({ onViewAll }: NotificationsMenuProps) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const router = useRouter();
  const {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotifications({
    autoRefresh: true,
    refreshInterval: 30000, // Refresh every 30 seconds
  });

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleNotificationClick = async (notification: Notification) => {
    // Mark as read if unread
    if (!notification.is_read) {
      try {
        await markAsRead(notification.id);
      } catch (_error) {
        console.error('Failed to mark notification as read');
      }
    }

    // Navigate to case if available
    if (notification.case_id) {
      router.push(`/employment/${notification.case_id}`);
    }

    handleClose();
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAsRead();
    } catch (_error) {
      console.error('Failed to mark all as read');
    }
  };

  const handleViewAll = () => {
    handleClose();
    if (onViewAll) {
      onViewAll();
    } else {
      router.push('/notifications');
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

  const getNotificationIcon = (type: string) => {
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
  };

  const formatTimestamp = (timestamp: string) => {
    try {
      return formatDistanceToNow(new Date(timestamp), {
        addSuffix: true,
        locale: sv,
      });
    } catch {
      return timestamp;
    }
  };

  // Get only the latest 5 notifications for the menu
  const recentNotifications = notifications.slice(0, 5);

  return (
    <>
      <IconButton
        color="inherit"
        onClick={handleClick}
        sx={{
          '&:hover': {
            bgcolor: 'rgba(0, 0, 0, 0.05)',
          },
        }}
      >
        <Badge badgeContent={unreadCount} color="error">
          <NotificationsIcon />
        </Badge>
      </IconButton>
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleClose}
        disableScrollLock
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'right',
        }}
        transformOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
        sx={{ mt: 1 }}
        PaperProps={{
          sx: {
            maxHeight: 500,
            width: 400,
            maxWidth: '90vw',
          },
        }}
      >
        <Box
          sx={{
            px: 2,
            py: 1.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Notifikationer
          </Typography>
          {unreadCount > 0 && (
            <Button
              size="small"
              startIcon={<CheckCircleIcon />}
              onClick={handleMarkAllAsRead}
              sx={{ textTransform: 'none' }}
            >
              Markera alla
            </Button>
          )}
        </Box>
        <Divider />
        {(() => {
          if (loading && notifications.length === 0) {
            return (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress size={24} />
              </Box>
            );
          }
          if (recentNotifications.length === 0) {
            return (
              <Box sx={{ px: 2, py: 4, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  Inga notifikationer
                </Typography>
              </Box>
            );
          }
          return (
          <List sx={{ p: 0 }}>
            {recentNotifications.map((notification) => (
              <ListItem
                key={notification.id}
                disablePadding
                sx={{
                  bgcolor: notification.is_read ? 'transparent' : 'action.hover',
                  borderLeft: notification.is_read ? 'none' : '3px solid',
                  borderColor: 'primary.main',
                }}
                secondaryAction={
                  <IconButton
                    edge="end"
                    size="small"
                    onClick={(e) => handleDelete(notification.id, e)}
                    sx={{
                      opacity: 0.6,
                      '&:hover': {
                        opacity: 1,
                        color: 'error.main',
                      },
                    }}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                }
              >
                <ListItemButton onClick={() => handleNotificationClick(notification)}>
                  <Box sx={{ display: 'flex', gap: 1.5, width: '100%', pr: 4 }}>
                    <Box sx={{ fontSize: '1.5rem', flexShrink: 0 }}>
                      {getNotificationIcon(notification.type)}
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: notification.is_read ? 400 : 600,
                            flex: 1,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {notification.title}
                        </Typography>
                        {!notification.is_read && (
                          <CircleIcon sx={{ fontSize: 8, color: 'primary.main' }} />
                        )}
                      </Box>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{
                          display: 'block',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {notification.message}
                      </Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                        <Typography variant="caption" color="text.secondary">
                          {formatTimestamp(notification.created_at)}
                        </Typography>
                        {notification.case_number && (
                          <Chip
                            label={notification.case_number}
                            size="small"
                            sx={{ height: 18, fontSize: '0.65rem' }}
                          />
                        )}
                      </Box>
                    </Box>
                  </Box>
                </ListItemButton>
              </ListItem>
            ))}
          </List>
          );
        })()}

        {notifications.length > 0 && [
          <Divider key="view-all-divider" />,
          <MenuItem
            key="view-all"
            onClick={handleViewAll}
            sx={{
              justifyContent: 'center',
              color: 'primary.main',
              fontWeight: 600,
              py: 1.5,
            }}
          >
            Visa alla notifikationer
            {notifications.length > 5 && ` (${notifications.length})`}
          </MenuItem>,
        ]}
      </Menu>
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
    </>
  );
}
