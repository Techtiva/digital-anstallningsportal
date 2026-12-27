'use client';

import { useRouter } from 'next/navigation';
import {
  Block as BlockIcon,
  Home as HomeIcon,
  ContactSupport as SupportIcon,
} from '@mui/icons-material';
import { Box, Container, Paper, Typography, Button, Alert } from '@mui/material';

export default function UnauthorizedPage() {
  const router = useRouter();

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        backgroundImage: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
      }}
    >
      <Container maxWidth="md">
        <Paper
          elevation={8}
          sx={{
            p: 6,
            borderRadius: 2,
            textAlign: 'center',
          }}
        >
          {/* Icon */}
          <BlockIcon
            sx={{
              fontSize: 100,
              color: 'error.main',
              mb: 3,
            }}
          />

          {/* Header */}
          <Typography variant="h3" component="h1" sx={{ fontWeight: 600, mb: 2 }}>
            Åtkomst nekad
          </Typography>

          <Typography variant="h6" color="text.secondary" sx={{ mb: 4 }}>
            Du har inte behörighet att komma åt denna sida
          </Typography>

          {/* Alert */}
          <Alert severity="warning" sx={{ mb: 4, textAlign: 'left' }}>
            <Typography variant="body2">
              <strong>Varför ser jag detta?</strong>
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              • Du är inte inloggad
              <br />
              • Din användarroll har inte tillräckliga behörigheter
              <br />• Sidan kräver en högre behörighetsnivå än du har
            </Typography>
          </Alert>

          {/* Actions */}
          <Box
            sx={{
              display: 'flex',
              gap: 2,
              justifyContent: 'center',
              flexWrap: 'wrap',
            }}
          >
            <Button
              variant="contained"
              size="large"
              startIcon={<HomeIcon />}
              onClick={() => router.push('/')}
              sx={{ minWidth: 200 }}
            >
              Gå till startsidan
            </Button>

            <Button
              variant="outlined"
              size="large"
              startIcon={<SupportIcon />}
              onClick={() => router.push('/help')}
              sx={{ minWidth: 200 }}
            >
              Kontakta support
            </Button>
          </Box>

          {/* Footer */}
          <Box sx={{ mt: 4, pt: 4, borderTop: '1px solid', borderColor: 'divider' }}>
            <Typography variant="body2" color="text.secondary">
              Om du tror att detta är ett fel, kontakta din systemadministratör eller HR-avdelningen
              för att få rätt behörigheter.
            </Typography>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
}
