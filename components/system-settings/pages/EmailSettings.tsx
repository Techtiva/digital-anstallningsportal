'use client';

import { useState } from 'react';
import { Send as SendIcon } from '@mui/icons-material';
import {
  Button,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
} from '@mui/material';
import {
  fallbackProps,
  SecretField,
  SettingsPage,
  SettingsSection,
} from '@/components/system-settings/SettingsPage';
import { useSystemSettings } from '@/components/system-settings/useSystemSettings';
import type { SmtpSettings } from '@/lib/settings/schema';

export default function EmailSettingsPage() {
  const s = useSystemSettings<SmtpSettings>('smtp');
  const [testing, setTesting] = useState(false);
  const v = s.value;

  const sendTest = async () => {
    setTesting(true);
    s.setMessage(null);
    try {
      const res = await fetch('/api/admin/system/smtp/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: v }),
      });
      const data = await res.json();
      s.setMessage(
        res.ok ? { type: 'success', text: data.message } : { type: 'error', text: data.error }
      );
    } finally {
      setTesting(false);
    }
  };

  return (
    <SettingsPage
      title="E-post"
      description="SMTP-server för utskick, t.ex. BankID-signeringslänken till arbetstagaren."
      loading={!v}
      meta={s.meta}
      message={s.message}
      saving={s.saving}
      onSave={() => void s.save()}
      hasSecrets
      actions={
        <Button
          variant="outlined"
          startIcon={testing ? <CircularProgress size={18} /> : <SendIcon />}
          onClick={() => void sendTest()}
          disabled={testing}
        >
          Skicka testmejl till mig
        </Button>
      }
    >
      {v && (
        <>
          <SettingsSection title="Server">
            <FormControlLabel
              control={
                <Switch checked={v.enabled} onChange={(e) => s.set('enabled', e.target.checked)} />
              }
              label="Skicka e-post"
            />
            <TextField
              label="SMTP-server"
              value={v.host}
              onChange={(e) => s.set('host', e.target.value)}
              error={Boolean(s.errors.host)}
              helperText={s.errors.host ?? 'T.ex. smtp.office365.com'}
              fullWidth
            />
            <TextField
              label="Port"
              type="number"
              value={v.port}
              onChange={(e) => s.set('port', Number(e.target.value))}
              error={Boolean(s.errors.port)}
              helperText={s.errors.port}
              sx={{ maxWidth: 200 }}
            />
            <TextField
              select
              label="Säkerhet"
              value={v.security}
              onChange={(e) => s.set('security', e.target.value)}
              sx={{ maxWidth: 360 }}
            >
              <MenuItem value="starttls">STARTTLS (oftast port 587)</MenuItem>
              <MenuItem value="tls">TLS från start (oftast port 465)</MenuItem>
              <MenuItem value="none">Ingen kryptering (bara intern relay)</MenuItem>
            </TextField>
          </SettingsSection>
          <SettingsSection title="Inloggning (valfri)">
            <TextField
              label="Användarnamn"
              value={v.username}
              onChange={(e) => s.set('username', e.target.value)}
              autoComplete="off"
              fullWidth
            />
            <SecretField
              label="Lösenord"
              value={v.password}
              isSet={Boolean(s.meta?.secretsSet.password)}
              error={s.errors.password}
              onChange={(val) => s.set('password', val)}
              onClear={() => s.clearSecret('password')}
            />
          </SettingsSection>
          <SettingsSection title="Avsändare">
            <TextField
              label="Skicka som (adress)"
              value={v.fromAddress}
              onChange={(e) => s.set('fromAddress', e.target.value)}
              error={Boolean(s.errors.fromAddress)}
              helperText={s.errors.fromAddress ?? 'T.ex. noreply@kommun.se'}
              fullWidth
            />
            <TextField
              label="Avsändarnamn"
              value={v.fromName}
              onChange={(e) => s.set('fromName', e.target.value)}
              fullWidth
              {...fallbackProps(s.meta, 'fromName')}
            />
          </SettingsSection>
        </>
      )}
    </SettingsPage>
  );
}
