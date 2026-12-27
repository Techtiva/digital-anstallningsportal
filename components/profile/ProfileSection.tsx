'use client';

import type { ReactNode } from 'react';
import { Paper, Typography, Divider } from '@mui/material';
import Grid from '@mui/material/Grid';

interface ProfileField {
  label: string;
  value: string;
}

interface ProfileSectionProps {
  title: string;
  icon: ReactNode;
  fields: ProfileField[];
}

export default function ProfileSection({ title, icon, fields }: ProfileSectionProps) {
  return (
    <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
      <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
        {icon}
        {title}
      </Typography>
      <Divider sx={{ mb: 2 }} />
      <Grid container spacing={2}>
        {fields.map((field, index) => (
          <Grid size={{ xs: 12, md: 6 }} key={index}>
            <Typography variant="caption" color="text.secondary" display="block">
              {field.label}
            </Typography>
            <Typography variant="body1">{field.value}</Typography>
          </Grid>
        ))}
      </Grid>
    </Paper>
  );
}
