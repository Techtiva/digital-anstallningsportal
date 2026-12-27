'use client';

import {
  Circle as CircleIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import {
  Box,
  Typography,
  ListItem,
  ListItemButton,
  Chip,
  IconButton,
} from '@mui/material';
import { getNotificationIcon, getNotificationTypeLabel, formatTimestamp } from '@/lib/notification-helpers';
import type { Notification } from '@/types/notifications';

interface NotificationItemProps {
  notification: Notification;
  onClick: () => void;
  onDelete: (event: React.MouseEvent) => void;
}

export function NotificationItem({ notification, onClick, onDelete }: NotificationItemProps) {
  return (
    <ListItem
      disablePadding
      sx={{
        bgcolor: notification.is_read ? 'transparent' : 'action.hover',
        borderLeft: notification.is_read ? 'none' : '4px solid',
        borderColor: 'primary.main',
      }}
      secondaryAction={
        <IconButton
          edge="end"
          onClick={onDelete}
          sx={{
            opacity: 0.6,
            '&:hover': {
              opacity: 1,
              color: 'error.main',
            },
          }}
        >
          <DeleteIcon />
        </IconButton>
      }
    >
      <ListItemButton onClick={onClick} sx={{ py: 2, px: 3, pr: 8 }}>
        <Box sx={{ display: 'flex', gap: 2, width: '100%', alignItems: 'flex-start' }}>
          <Box sx={{ fontSize: '2rem', flexShrink: 0, mt: 0.5 }}>
            {getNotificationIcon(notification.type)}
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                mb: 0.5,
                flexWrap: 'wrap',
              }}
            >
              <Typography
                variant="h6"
                sx={{
                  fontWeight: notification.is_read ? 400 : 600,
                  fontSize: '1rem',
                }}
              >
                {notification.title}
              </Typography>
              {!notification.is_read && (
                <CircleIcon sx={{ fontSize: 10, color: 'primary.main' }} />
              )}
            </Box>

            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {notification.message}
            </Typography>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography variant="caption" color="text.secondary">
                {formatTimestamp(notification.created_at)}
              </Typography>

              <Chip
                label={getNotificationTypeLabel(notification.type)}
                size="small"
                sx={{ height: 20, fontSize: '0.7rem' }}
              />

              {notification.case_number && (
                <Chip
                  label={notification.case_number}
                  size="small"
                  color="primary"
                  variant="outlined"
                  sx={{ height: 20, fontSize: '0.7rem' }}
                />
              )}
            </Box>
          </Box>
        </Box>
      </ListItemButton>
    </ListItem>
  );
}
