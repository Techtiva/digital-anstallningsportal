'use client';

import { Box, Container, Typography, Alert, CircularProgress } from '@mui/material';

interface PageLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  titleIcon?: React.ReactNode;
  error?: string | null;
  onErrorClose?: () => void;
  isLoading?: boolean;
  maxWidth?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

export function PageLayout({
  children,
  title,
  subtitle,
  titleIcon,
  error,
  onErrorClose,
  isLoading = false,
  maxWidth = 'md',
}: PageLayoutProps) {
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
      <Container maxWidth={maxWidth}>
        <Box sx={{ mb: 4 }}>
          {titleIcon ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
              {titleIcon}
              <Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>
                {title}
              </Typography>
            </Box>
          ) : (
            <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 600 }}>
              {title}
            </Typography>
          )}
          {subtitle && (
            <Typography variant="body1" color="text.secondary">
              {subtitle}
            </Typography>
          )}
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 3 }} onClose={onErrorClose}>
            {error}
          </Alert>
        )}

        {children}
      </Container>
    </Box>
  );
}
