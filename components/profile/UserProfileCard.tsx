'use client';

import { Box, Paper, Avatar, Typography, Chip } from '@mui/material';

interface UserProfileCardProps {
  firstName: string;
  lastName: string;
  position: string;
  roles: string[];
}

export default function UserProfileCard({
  firstName,
  lastName,
  position,
  roles,
}: UserProfileCardProps) {
  return (
    <Paper elevation={2} sx={{ p: 4, mb: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, mb: 4 }}>
        <Avatar
          sx={{
            width: 100,
            height: 100,
            bgcolor: 'primary.main',
            fontSize: '2.5rem',
            fontWeight: 600,
          }}
        >
          {firstName[0]}
          {lastName[0]}
        </Avatar>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 600, mb: 1 }}>
            {firstName} {lastName}
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 1 }}>
            {position}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {roles.map((role) => (
              <Chip key={role} label={role} size="small" color="primary" variant="outlined" />
            ))}
          </Box>
        </Box>
      </Box>
    </Paper>
  );
}
