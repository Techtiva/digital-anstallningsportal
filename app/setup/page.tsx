'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn, signOut } from 'next-auth/react';
import { CheckCircle as DoneIcon } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Paper,
  Step,
  StepButton,
  Stepper,
  TextField,
  Typography,
} from '@mui/material';
import { useBranding } from '@/components/brand/BrandingProvider';
import { LogoMark } from '@/components/brand/Logo';
import AppearanceSettings from '@/components/system-settings/pages/AppearanceSettings';
import DirectorySettings from '@/components/system-settings/pages/DirectorySettings';
import EmailSettings from '@/components/system-settings/pages/EmailSettings';
import {
  ModeSection,
  TestDataSection,
  useEnvironment,
} from '@/components/system-settings/pages/EnvironmentSettings';
import LoginSettings from '@/components/system-settings/pages/LoginSettings';
import PhoneSettings from '@/components/system-settings/pages/PhoneSettings';
import PopulationRegisterSettings from '@/components/system-settings/pages/PopulationRegisterSettings';
import ResponsibilityCodeSettings from '@/components/system-settings/pages/ResponsibilityCodeSettings';
import RolesSettings from '@/components/system-settings/pages/RolesSettings';
import UsersSettings from '@/components/system-settings/pages/UsersSettings';

/**
 * Installationsguiden: skapar den första administratören (med engångskoden från serverloggen)
 * och guidar sedan genom det som behövs för att börja använda systemet.
 */

interface Status {
  completed: boolean;
  needsAdmin: boolean;
  mode: 'test' | 'production';
  signedInAsAdmin: boolean;
  adminEmail?: string;
}

function Frame({ children }: { children: React.ReactNode }) {
  const { appName } = useBranding();
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 6 }}>
      <Container maxWidth="md">
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
          <LogoMark size={44} />
          <Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>
            Installera {appName}
          </Typography>
        </Box>
        {children}
      </Container>
    </Box>
  );
}

/** Steg 0: skapa den första administratören */
function CreateAdmin({ onCreated }: { onCreated: () => void }) {
  const [form, setForm] = useState({ code: '', name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      setError('Lösenorden är inte lika');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/setup/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Kunde inte skapa administratören');
        return;
      }
      const result = await signIn('local', {
        email: form.email,
        password: form.password,
        redirect: false,
      });
      if (!result?.ok) {
        setError(
          'Administratören är skapad men inloggningen misslyckades; ladda om sidan och logga in.'
        );
        return;
      }
      onCreated();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 4 }}>
      <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
        Skapa administratör
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Installationskoden skrivs i serverns logg när tjänsten startar, t.ex. med{' '}
        <Box component="code" sx={{ fontFamily: 'monospace' }}>
          docker compose logs app
        </Box>
        . Administratören får systemadministratörsrollen och kan sedan konfigurera resten.
      </Typography>
      <Box component="form" onSubmit={(e) => void submit(e)} sx={{ display: 'grid', gap: 2 }}>
        <TextField
          label="Installationskod"
          value={form.code}
          onChange={set('code')}
          placeholder="XXXX-XXXX-XXXX"
          required
          autoFocus
        />
        <TextField label="Namn" value={form.name} onChange={set('name')} required />
        <TextField
          label="E-post"
          type="email"
          value={form.email}
          onChange={set('email')}
          helperText="Används för inloggning. I produktion: samma adress som du har i din SSO-inloggning."
          required
        />
        <TextField
          label="Lösenord"
          type="password"
          value={form.password}
          onChange={set('password')}
          helperText="Minst 12 tecken"
          autoComplete="new-password"
          required
        />
        <TextField
          label="Upprepa lösenord"
          type="password"
          value={form.confirm}
          onChange={set('confirm')}
          autoComplete="new-password"
          required
        />
        {error && <Alert severity="error">{error}</Alert>}
        <Box>
          <Button
            type="submit"
            variant="contained"
            size="large"
            disabled={busy}
            startIcon={busy ? <CircularProgress size={18} /> : undefined}
          >
            Skapa och fortsätt
          </Button>
        </Box>
      </Box>
    </Paper>
  );
}

/** Admin finns men är inte inloggad (t.ex. guiden avbröts) */
function AdminSignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await signIn('local', { email, password, redirect: false });
    if (result?.ok && !result.error) onSignedIn();
    else setError(true);
  };
  return (
    <Paper variant="outlined" sx={{ p: 4 }}>
      <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
        Logga in som administratör för att fortsätta installationen
      </Typography>
      <Box component="form" onSubmit={(e) => void submit(e)} sx={{ display: 'grid', gap: 2 }}>
        <TextField
          label="E-post"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
        />
        <TextField
          label="Lösenord"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <Alert severity="error">Fel e-post eller lösenord.</Alert>}
        <Box>
          <Button type="submit" variant="contained">
            Logga in
          </Button>
        </Box>
      </Box>
    </Paper>
  );
}

function Wizard({ adminEmail }: { adminEmail: string }) {
  const router = useRouter();
  const { env, setEnv, message, setMode } = useEnvironment();
  const [active, setActive] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);

  if (!env) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  const test = env.mode === 'test';
  const steps: { label: string; optional?: string; content: React.ReactNode }[] = [
    {
      label: 'Miljö',
      content: (
        <>
          <ModeSection env={env} onSelect={(mode) => void setMode(mode)} />
          {message && <Alert severity={message.type}>{message.text}</Alert>}
        </>
      ),
    },
    { label: 'Utseende', optional: 'Valfritt', content: <AppearanceSettings /> },
    {
      label: 'Inloggning',
      optional: test ? 'Valfritt i test' : undefined,
      content: (
        <>
          <Alert severity="info" sx={{ mb: 2 }}>
            {test
              ? 'I testläge kan alla logga in med e-post och lösenord. Konfigurera SSO här om ni vill prova det också.'
              : `I produktion krävs minst en SSO-metod. Efter installationen loggar du in via SSO med ${adminEmail}; kontot kopplas då automatiskt.`}
          </Alert>
          <LoginSettings />
        </>
      ),
    },
    { label: 'E-post', optional: 'Valfritt', content: <EmailSettings /> },
    { label: 'Användarsynk', optional: 'Valfritt', content: <DirectorySettings /> },
    { label: 'Roller & grupper', optional: 'Valfritt', content: <RolesSettings /> },
    { label: 'Ansvarskoder', optional: 'Valfritt', content: <ResponsibilityCodeSettings /> },
    { label: 'Telefonnummer', optional: 'Valfritt', content: <PhoneSettings /> },
    { label: 'Folkbokföring', optional: 'Valfritt', content: <PopulationRegisterSettings /> },
    ...(test
      ? [
          {
            label: 'Testdata & användare',
            content: (
              <>
                <TestDataSection
                  hasTestData={env.hasTestData}
                  onSeeded={() => setEnv({ ...env, hasTestData: true })}
                />
                <Paper variant="outlined" sx={{ p: 3 }}>
                  <UsersSettings />
                </Paper>
              </>
            ),
          },
        ]
      : []),
    {
      label: 'Klart',
      content: (
        <Paper variant="outlined" sx={{ p: 4 }}>
          <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
            Slutför installationen
          </Typography>
          {test ? (
            <Typography sx={{ mb: 2 }}>
              Systemet körs i <strong>testläge</strong>. Du och testanvändarna loggar in med e-post
              och lösenord. Allt går att ändra senare under Administration &gt; Systeminställningar.
            </Typography>
          ) : (
            <Typography sx={{ mb: 2 }}>
              Systemet körs i <strong>produktionsläge</strong>. Lokal inloggning stängs av när du
              slutför; du loggas ut och loggar sedan in via SSO med <strong>{adminEmail}</strong>.
            </Typography>
          )}
          {finishError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {finishError}
            </Alert>
          )}
          <Button
            variant="contained"
            size="large"
            startIcon={finishing ? <CircularProgress size={18} /> : <DoneIcon />}
            disabled={finishing}
            onClick={() => void finish()}
          >
            Slutför
          </Button>
        </Paper>
      ),
    },
  ];

  async function finish() {
    setFinishing(true);
    setFinishError(null);
    try {
      const res = await fetch('/api/setup/complete', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setFinishError(data.error ?? 'Kunde inte slutföra');
        return;
      }
      if (data.mode === 'production') await signOut({ callbackUrl: '/auth/signin' });
      else router.replace('/');
    } finally {
      setFinishing(false);
    }
  }

  const step = Math.min(active, steps.length - 1);
  return (
    <>
      <Stepper nonLinear activeStep={step} alternativeLabel sx={{ mb: 4 }}>
        {steps.map((s, i) => (
          <Step key={s.label}>
            <StepButton
              onClick={() => setActive(i)}
              optional={
                s.optional && (
                  <Typography variant="caption" color="text.secondary">
                    {s.optional}
                  </Typography>
                )
              }
            >
              {s.label}
            </StepButton>
          </Step>
        ))}
      </Stepper>
      <Box sx={{ mb: 3 }}>{steps[step].content}</Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <Button disabled={step === 0} onClick={() => setActive(step - 1)}>
          Tillbaka
        </Button>
        {step < steps.length - 1 && (
          <Button variant="outlined" onClick={() => setActive(step + 1)}>
            {steps[step].optional ? 'Nästa (spara först om du ändrat)' : 'Nästa'}
          </Button>
        )}
      </Box>
    </>
  );
}

export default function SetupPage() {
  const [status, setStatus] = useState<Status | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/setup/status', { cache: 'no-store' });
    setStatus(await res.json());
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  if (!status) {
    return (
      <Frame>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      </Frame>
    );
  }

  if (status.completed) {
    return (
      <Frame>
        <Alert severity="success" action={<Button href="/">Till startsidan</Button>}>
          Systemet är redan installerat. Inställningar ändras under Administration &gt;
          Systeminställningar.
        </Alert>
      </Frame>
    );
  }

  return (
    <Frame>
      {status.needsAdmin && <CreateAdmin onCreated={() => void load()} />}
      {!status.needsAdmin && !status.signedInAsAdmin && (
        <AdminSignIn onSignedIn={() => void load()} />
      )}
      {status.signedInAsAdmin && <Wizard adminEmail={status.adminEmail ?? ''} />}
    </Frame>
  );
}
