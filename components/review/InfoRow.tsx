import { Box, Typography } from '@mui/material';

interface InfoRowProps {
  label: string;
  value: React.ReactNode;
  show?: boolean;
}

export function InfoRow({ label, value, show = true }: InfoRowProps) {
  if (!show || !value || value === '-') return null;

  return (
    <Box sx={{ mb: 1.5 }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
        {label}
      </Typography>
      <Typography variant="body1" sx={{ fontWeight: 500 }}>
        {value}
      </Typography>
    </Box>
  );
}
