'use client';

import { Box, Container, Typography } from '@mui/material';
import { useBranding } from '@/components/brand/BrandingProvider';
import Dashboard from '@/components/Dashboard';

export default function Home() {
  const { appName } = useBranding();
  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: 'background.default',
        py: 6,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
      }}
    >
      <Container maxWidth="lg">
        <Box
          sx={{
            textAlign: 'center',
            mb: 6,
          }}
        >
          <Typography
            variant="h2"
            component="h1"
            gutterBottom
            sx={{
              fontWeight: 700,
              fontSize: { xs: '2rem', md: '3rem' },
              mb: 2,
              color: 'text.primary',
            }}
          >
            {appName}
          </Typography>
          <Typography
            variant="h6"
            sx={{
              fontWeight: 400,
              color: 'text.secondary',
              maxWidth: '600px',
              mx: 'auto',
            }}
          >
            Effektivisera och digitalisera er rekryteringsprocess
          </Typography>
        </Box>
      </Container>
      <Box sx={{ width: '100%', display: 'flex', justifyContent: 'center', px: 3 }}>
        <Box sx={{ maxWidth: 1200, width: '100%' }}>
          <Dashboard />
        </Box>
      </Box>
    </Box>
  );
}
