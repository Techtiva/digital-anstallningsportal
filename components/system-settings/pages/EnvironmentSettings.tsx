'use client';

import { useEffect, useState } from 'react';
import { DataObject as DataIcon } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  Paper,
  Radio,
  RadioGroup,
  Typography,
} from '@mui/material';

export interface EnvironmentState {
  completed: boolean;
  mode: 'test' | 'production';
  localLogin: boolean;
  ssoConfigured: boolean;
  hasTestData: boolean;
}

const tableLabels: Record<string, string> = {
  case_employment_forms: 'anställningsformer',
  temporary_employment_types: 'tidsbegränsade former',
  positions: 'titlar',
  collective_agreements: 'kollektivavtal',
  regulations: 'regelverk',
  fulltime_standards: 'heltidsmått',
  salary_types: 'löneformer',
  leave_salary_options: 'semester-/ferieval',
  work_time_types: 'arbetstidstyper',
  register_extract_types: 'registerutdrag',
  salary_supplement_notes: 'lönetillägg',
  responsibility_codes: 'ansvarskoder (per användare)',
};

/** Läsning och byte av miljöläge; delas av sidan Miljö och installationsguiden */
export function useEnvironment() {
  const [env, setEnv] = useState<EnvironmentState | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/admin/system/environment')
      .then(async (res) =>
        res.ok
          ? setEnv(await res.json())
          : setMessage({ type: 'error', text: 'Kunde inte läsa miljön' })
      )
      .catch(() => setMessage({ type: 'error', text: 'Kunde inte läsa miljön' }));
  }, []);

  const setMode = async (mode: EnvironmentState['mode']) => {
    setMessage(null);
    const res = await fetch('/api/admin/system/environment', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode }),
    });
    const data = await res.json();
    if (res.ok) setEnv(data);
    else setMessage({ type: 'error', text: data.error });
  };

  return { env, setEnv, message, setMessage, setMode };
}

export function ModeSection({
  env,
  onSelect,
}: {
  env: EnvironmentState;
  onSelect: (mode: EnvironmentState['mode']) => void;
}) {
  return (
    <Paper variant="outlined" sx={{ p: 3, mb: 2 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
        Miljö
      </Typography>
      <RadioGroup
        value={env.mode}
        onChange={(e) => onSelect(e.target.value as EnvironmentState['mode'])}
      >
        <FormControlLabel
          value="test"
          control={<Radio />}
          label={
            <Box sx={{ py: 1 }}>
              <Typography sx={{ fontWeight: 500 }}>Test</Typography>
              <Typography variant="body2" color="text.secondary">
                Inloggning med e-post och lösenord, användare kan skapas manuellt under
                Administration, och testdata (titlar, ansvarskoder, avtal) kan läggas in för att
                prova hela flödet. SSO är valfritt.
              </Typography>
            </Box>
          }
        />
        <FormControlLabel
          value="production"
          control={<Radio />}
          label={
            <Box sx={{ py: 1 }}>
              <Typography sx={{ fontWeight: 500 }}>Produktion</Typography>
              <Typography variant="body2" color="text.secondary">
                Inloggning endast via SSO (Entra, SAML eller OIDC); lokala konton stängs av.
                Användare kommer från inloggningen, LDAP eller SCIM. Referensdata läggs in under
                Administration.
              </Typography>
            </Box>
          }
        />
      </RadioGroup>
      {env.mode === 'production' && !env.ssoConfigured && (
        <Alert severity="warning" sx={{ mt: 1 }}>
          Ingen SSO-metod är aktiv ännu. Den krävs i produktion, eftersom lokala konton då stängs
          av.
        </Alert>
      )}
    </Paper>
  );
}

export function TestDataSection({
  hasTestData,
  onSeeded,
}: {
  hasTestData: boolean;
  onSeeded?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const seed = async () => {
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch('/api/admin/system/test-data', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setResult({ type: 'error', text: data.error });
        return;
      }
      const added = Object.entries(data.added as Record<string, number>)
        .filter(([, n]) => n > 0)
        .map(([t, n]) => `${n} ${tableLabels[t] ?? t}`);
      setResult({
        type: 'success',
        text: added.length ? `Inlagt: ${added.join(', ')}.` : 'All testdata fanns redan.',
      });
      onSeeded?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 3, mb: 2 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
        Testdata
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Ett litet urval för att kunna prova hela flödet: 4 titlar, 4 ansvarskoder (ges till alla
        användare), kollektivavtal AB, LAS, heltidsmått, månads- och timlön m.m. Befintliga
        uppgifter ändras inte och knappen kan köras flera gånger.
      </Typography>
      <Button
        variant={hasTestData ? 'outlined' : 'contained'}
        startIcon={busy ? <CircularProgress size={18} /> : <DataIcon />}
        onClick={() => void seed()}
        disabled={busy}
      >
        {hasTestData ? 'Komplettera testdata' : 'Lägg in testdata'}
      </Button>
      {result && (
        <Alert severity={result.type} sx={{ mt: 2 }}>
          {result.text}
        </Alert>
      )}
    </Paper>
  );
}

/** Sidan Systeminställningar > Miljö */
export default function EnvironmentSettings() {
  const { env, setEnv, message, setMode } = useEnvironment();
  return (
    <Box sx={{ maxWidth: 820 }}>
      <Typography variant="h5" sx={{ fontWeight: 600, mb: 0.5 }}>
        Miljö
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Om systemet körs för test eller produktion. Bytet gäller direkt.
      </Typography>
      {!env ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          <ModeSection env={env} onSelect={(mode) => void setMode(mode)} />
          {message && (
            <Alert severity={message.type} sx={{ mb: 2 }}>
              {message.text}
            </Alert>
          )}
          {env.mode === 'test' && (
            <TestDataSection
              hasTestData={env.hasTestData}
              onSeeded={() => setEnv({ ...env, hasTestData: true })}
            />
          )}
        </>
      )}
    </Box>
  );
}
