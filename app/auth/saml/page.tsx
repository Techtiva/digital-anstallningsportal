'use client';

import { Suspense, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { Box, CircularProgress, Typography } from '@mui/material';

/**
 * Sista steget i SAML-inloggningen: ACS har validerat svaret och satt en engångscookie,
 * som credentials-providern "saml" löser in mot en next-auth-session.
 */
function CompleteSamlSignIn() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const requested = searchParams.get('callbackUrl') ?? '/';
    const callbackUrl = requested.startsWith('/') && !requested.startsWith('//') ? requested : '/';

    void signIn('saml', { redirect: false, callbackUrl }).then((result) => {
      if (result?.ok && !result.error) {
        window.location.href = callbackUrl;
      } else {
        router.replace('/auth/signin?error=SAML');
      }
    });
  }, [router, searchParams]);

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
      <CircularProgress />
      <Typography color="text.secondary">Loggar in…</Typography>
    </Box>
  );
}

export default function SamlCompletePage() {
  return (
    <Suspense>
      <CompleteSamlSignIn />
    </Suspense>
  );
}
