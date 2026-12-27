'use client';

import { Box, Container, Typography, Alert, CircularProgress } from '@mui/material';

interface StepLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle: string;
  error?: string | null;
  onErrorClose?: () => void;
  isLoading?: boolean;
}

export function StepLayout({
  children,
  title,
  subtitle,
  error,
  onErrorClose,
  isLoading = false,
}: StepLayoutProps) {
  if (isLoading) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          bgcolor: 'background.default',
          py: 6,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 6 }}>
      <Container maxWidth="lg">
        {error && (
          <Alert severity="error" sx={{ mb: 3 }} onClose={onErrorClose}>
            {error}
          </Alert>
        )}

        <Box sx={{ mb: 4 }}>
          <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 600 }}>
            {title}
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {subtitle}
          </Typography>
        </Box>

        {children}
      </Container>
    </Box>
  );
}
