'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import {
  Microsoft as MicrosoftIcon,
  Key as KeyIcon,
} from '@mui/icons-material';
import {
  Box,
  Container,
  Paper,
  Typography,
  Button,
  Alert,
  Divider,
  TextField,
} from '@mui/material';
import { Logo } from '@/components/brand/Logo';

export interface SignInMethod {
  id: 'entra' | 'saml' | 'oidc';
  /** next-auths provider-id */
  providerId: string;
  displayName: string;
  isDefault: boolean;
}

interface SignInFormProps {
  /** Aktiva metoder, den förvalda först */
  methods: SignInMethod[];
  /** Lokala konton (testläge): formulär för e-post och lösenord */
  localLogin: boolean;
  error?: string;
}

function startSignIn(method: SignInMethod) {
  if (method.id === 'saml') {
    // SAML hanteras utanför next-auth; flödet slutar på /auth/saml som skapar sessionen
    window.location.href = '/api/auth/saml/login?callbackUrl=%2F';
    return;
  }
  void signIn(method.providerId, { callbackUrl: '/' });
}

/** E-post och lösenord (lokala konton i testläge) */
function LocalSignIn() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFailed(false);
    const result = await signIn('local', { email, password, redirect: false });
    setBusy(false);
    if (result?.ok && !result.error) router.replace('/');
    else setFailed(true);
  };

  return (
    <Box component="form" onSubmit={(e) => void submit(e)} sx={{ display: 'grid', gap: 2 }}>
      <TextField
        label="E-post"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="username"
        required
        fullWidth
      />
      <TextField
        label="Lösenord"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="current-password"
        required
        fullWidth
      />
      {failed && (
        <Alert severity="error">
          Fel e-post eller lösenord, eller för många försök. Försök igen.
        </Alert>
      )}
      <Button
        type="submit"
        variant="contained"
        size="large"
        disabled={busy}
        sx={{ textTransform: 'none', fontWeight: 600 }}
      >
        Logga in
      </Button>
    </Box>
  );
}

export default function SignInForm({ methods, localLogin, error }: SignInFormProps) {
  const [primary, ...others] = methods;

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 6 }}>
      <Container maxWidth="sm">
        {/* Header */}
        <Box sx={{ mb: 4, textAlign: 'center' }}>
          <Box
            sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2, mb: 2 }}
          >
            <Box component="h1" sx={{ m: 0 }}>
              <Logo size={56} />
            </Box>
          </Box>
        </Box>

        {/* Login Paper */}
        <Paper elevation={2} sx={{ p: 4 }}>
          <Typography variant="h5" sx={{ fontWeight: 600, mb: 3, textAlign: 'center' }}>
            Logga in
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 3 }}>
              Inloggningen misslyckades. Försök igen eller kontakta IT-support.
            </Alert>
          )}

          {localLogin && (
            <>
              <Alert severity="info" sx={{ mb: 2 }}>
                Testläge: logga in med e-post och lösenord.
              </Alert>
              <LocalSignIn />
              {primary && (
                <Divider sx={{ my: 3 }}>
                  <Typography variant="caption" color="text.secondary">
                    eller
                  </Typography>
                </Divider>
              )}
            </>
          )}

          {!primary && !localLogin && (
            <Alert severity="warning">
              Ingen inloggningsmetod är aktiverad. Kontakta systemadministratören.
            </Alert>
          )}
          {primary && (
            <>
              <Alert severity="info" sx={{ mb: 3 }}>
                Logga in med ditt {primary.displayName}-konto för att komma åt systemet. Endast
                auktoriserade användare har tillgång.
              </Alert>

              {/* Förvald metod */}
              <Button
                variant="contained"
                size="large"
                fullWidth
                onClick={() => startSignIn(primary)}
                startIcon={primary.id === 'entra' ? <MicrosoftIcon /> : <KeyIcon />}
                sx={{
                  py: 1.5,
                  fontSize: '1.1rem',
                  fontWeight: 600,
                  textTransform: 'none',
                  ...(primary.id === 'entra' && {
                    bgcolor: '#0078d4',
                    '&:hover': {
                      bgcolor: '#106ebe',
                    },
                  }),
                }}
              >
                Logga in med {primary.displayName}
              </Button>

              {/* Övriga aktiva metoder */}
              {others.length > 0 && (
                <>
                  <Divider sx={{ my: 3 }}>
                    <Typography variant="caption" color="text.secondary">
                      eller
                    </Typography>
                  </Divider>
                  <Box sx={{ display: 'grid', gap: 1.5 }}>
                    {others.map((method) => (
                      <Button
                        key={method.id}
                        variant="outlined"
                        fullWidth
                        onClick={() => startSignIn(method)}
                        startIcon={method.id === 'entra' ? <MicrosoftIcon /> : <KeyIcon />}
                        sx={{ textTransform: 'none' }}
                      >
                        Logga in med {method.displayName}
                      </Button>
                    ))}
                  </Box>
                </>
              )}
            </>
          )}

          {/* Footer */}
          <Box sx={{ mt: 3, textAlign: 'center' }}>
            <Typography variant="caption" color="text.secondary">
              Har du problem med inloggningen? Kontakta IT-support
            </Typography>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
}
