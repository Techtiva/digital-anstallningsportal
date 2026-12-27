'use client';

import { useEffect, useState } from 'react';
import { NetworkCheck as TestIcon } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { SecretField, SettingsPage, SettingsSection } from '@/components/system-settings/SettingsPage';
import { useSystemSettings } from '@/components/system-settings/useSystemSettings';
import { NAVET_URLS } from '@/lib/navet/urls';
import type { NavetSettings } from '@/lib/settings/schema';

/**
 * Systeminställningar > Folkbokföring: uppslag av arbetstagarens personuppgifter hos Skatteverket
 * (Folkbokföringsuppgifter för offentliga aktörer). Avstängt fylls uppgifterna i för hand.
 */
export default function PopulationRegisterSettings() {
  const s = useSystemSettings<NavetSettings>('navet');
  const [testing, setTesting] = useState(false);
  const [testNumber, setTestNumber] = useState('');
  const [mode, setMode] = useState<'test' | 'production' | null>(null);
  const v = s.value;

  // Tjänstens eget läge, för rekommendationen nedan
  useEffect(() => {
    void fetch('/api/admin/system/environment')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { mode?: 'test' | 'production' } | null) => setMode(d?.mode ?? null));
  }, []);

  const runTest = async () => {
    setTesting(true);
    s.setMessage(null);
    try {
      const res = await fetch('/api/admin/system/navet/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: v, personalNumber: testNumber || undefined }),
      });
      const data = await res.json();
      s.setMessage(res.ok ? { type: 'success', text: data.message } : { type: 'error', text: data.error });
    } finally {
      setTesting(false);
    }
  };

  const secret = (field: keyof NavetSettings & string, label: string, multiline?: boolean) => (
    <SecretField
      label={label}
      value={(v?.[field] as string | undefined) ?? ''}
      isSet={Boolean(s.meta?.secretsSet[field])}
      error={s.errors[field]}
      onChange={(val) => s.set(field, val)}
      onClear={() => s.clearSecret(field)}
      multiline={multiline}
    />
  );

  const text = (field: keyof NavetSettings & string, label: string, helper?: string) => (
    <TextField
      label={label}
      value={(v?.[field] as string | undefined) ?? ''}
      onChange={(e) => s.set(field, e.target.value)}
      error={Boolean(s.errors[field])}
      helperText={s.errors[field] ?? helper}
      autoComplete="off"
      fullWidth
    />
  );

  const urls = v ? NAVET_URLS[v.environment] : NAVET_URLS.test;

  return (
    <SettingsPage
      title="Folkbokföring"
      description="Hämta arbetstagarens namn och adress från Skatteverket (Folkbokföringsuppgifter för offentliga aktörer). Avstängt fylls personuppgifterna i för hand."
      loading={!v}
      meta={s.meta}
      message={s.message}
      saving={s.saving}
      onSave={() => void s.save()}
      hasSecrets
      actions={
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField
            size="small"
            label="Testa med personnummer (valfritt)"
            value={testNumber}
            onChange={(e) => setTestNumber(e.target.value)}
            sx={{ minWidth: 260 }}
          />
          <Button
            variant="outlined"
            startIcon={testing ? <CircularProgress size={18} /> : <TestIcon />}
            onClick={() => void runTest()}
            disabled={testing}
          >
            Testa anslutning
          </Button>
        </Box>
      }
    >
      {v && (
        <>
          <SettingsSection title="Uppslag">
            <FormControlLabel
              control={<Switch checked={v.enabled} onChange={(e) => s.set('enabled', e.target.checked)} />}
              label="Hämta personuppgifter från folkbokföringen"
            />
            {mode === 'test' && v.enabled && v.environment === 'production' && (
              <Alert severity="warning">
                Tjänsten är i testläge men uppslagen går mot Skatteverkets produktion, alltså riktiga
                personuppgifter.
              </Alert>
            )}
            {!v.enabled && (
              <Alert severity="info">
                Avstängt: personuppgifterna fylls i för hand i anställningsflödet
                {mode === 'test' ? ' (rekommenderat i testläge)' : ''}.
              </Alert>
            )}
            <TextField
              select
              label="Skatteverkets miljö"
              value={v.environment}
              onChange={(e) => s.set('environment', e.target.value)}
              helperText="Testmiljön har bara Skatteverkets testpersoner"
              sx={{ maxWidth: 360 }}
            >
              <MenuItem value="test">Test (api.test.skatteverket.se)</MenuItem>
              <MenuItem value="production">Produktion (api.skatteverket.se)</MenuItem>
            </TextField>
          </SettingsSection>

          <SettingsSection title="Beställning hos Navet">
            {text('organisationsnummer', 'Organisationsnummer', '12 siffror, t.ex. 162120000000')}
            {text('bestallningsidentitet', 'Beställningsidentitet', 'Från anslutningen till Navet, t.ex. 00000236-FO01-0001')}
          </SettingsSection>

          <SettingsSection title="API-nycklar">
            <Typography variant="body2" color="text.secondary">
              Nycklarna från Skatteverkets utvecklarportal består av två par: ett för OAuth2-token
              (scope fbfuppgoffakt) och ett för API-gatewayen.
            </Typography>
            {text('oauthClientId', 'OAuth2 client id')}
            {secret('oauthClientSecret', 'OAuth2 client secret')}
            {text('apiClientId', 'API-gateway client id')}
            {secret('apiClientSecret', 'API-gateway client secret')}
          </SettingsSection>

          <SettingsSection title="Organisationscertifikat">
            <Typography variant="body2" color="text.secondary">
              Token hämtas med organisationens certifikat (PEM). Från en .p12-fil:{' '}
              <Box component="code" sx={{ fontFamily: 'monospace' }}>
                openssl pkcs12 -in org.p12 -clcerts -nokeys
              </Box>{' '}
              respektive{' '}
              <Box component="code" sx={{ fontFamily: 'monospace' }}>
                -nocerts
              </Box>
              .
            </Typography>
            <TextField
              label="Certifikat (PEM)"
              value={v.certificate}
              onChange={(e) => s.set('certificate', e.target.value)}
              error={Boolean(s.errors.certificate)}
              helperText={s.errors.certificate ?? '-----BEGIN CERTIFICATE----- …'}
              multiline
              minRows={3}
              fullWidth
              slotProps={{ htmlInput: { sx: { fontFamily: 'monospace', fontSize: 12 } } }}
            />
            {secret('privateKey', 'Privat nyckel (PEM)', true)}
            {secret('privateKeyPassphrase', 'Lösenfras för nyckeln (om krypterad)')}
          </SettingsSection>

          <SettingsSection title="Adresser (avancerat)">
            <TextField
              label="Token-tjänst"
              value={v.tokenUrl}
              onChange={(e) => s.set('tokenUrl', e.target.value)}
              placeholder={urls.token}
              helperText="Tomt: Skatteverkets adress för vald miljö"
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
            />
            <TextField
              label="API"
              value={v.apiBaseUrl}
              onChange={(e) => s.set('apiBaseUrl', e.target.value)}
              placeholder={urls.api}
              helperText="Tomt: Skatteverkets adress för vald miljö"
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
            />
          </SettingsSection>
        </>
      )}
    </SettingsPage>
  );
}
