'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CloudDownload as TestIcon,
  Description as SpecIcon,
  Sync as SyncIcon,
} from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  Link,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material';
import EntraSyncSection from '@/components/system-settings/EntraSyncSection';
import {
  fallbackProps,
  SecretField,
  SettingsPage,
  SettingsSection,
} from '@/components/system-settings/SettingsPage';
import { useSystemSettings } from '@/components/system-settings/useSystemSettings';
import { formatDateTime } from '@/lib/format-date';
import type { ResponsibilityCodeSettings } from '@/lib/settings/schema';

interface Counts {
  managers: number;
  matched: number;
  unmatched: number;
  invalid: number;
  inserted: number;
  updated: number;
  deactivated: number;
}

interface SyncStatus {
  startedAt: string;
  finishedAt: string;
  ok: boolean;
  error?: string;
  trigger: 'manual' | 'schedule' | 'ldap';
  source: 'ldap' | 'api';
  counts?: Counts;
  unmatchedSample?: string[];
}

const SPEC_URL = '/openapi/ansvarskoder-v1.yaml';

const EXAMPLE = `GET https://ekonomi.example.se/api/responsibility-codes
X-API-Key: <nyckel>

200 OK
{
  "managers": [
    {
      "personalNumber": "198704012395",
      "responsibilityCodes": [
        { "code": "4000", "name": "IT-avdelningen" },
        { "code": "4100", "name": "IT-support", "description": "Support och service" }
      ]
    }
  ],
  "next": null
}`;

function countsText(c: Counts): string {
  return [
    `${c.managers} chefer i källan, ${c.matched} matchade konton`,
    c.unmatched ? `${c.unmatched} utan konto` : '',
    c.invalid ? `${c.invalid} ogiltiga personnummer` : '',
    `${c.inserted} nya koder, ${c.updated} ändrade, ${c.deactivated} inaktiverade`,
  ]
    .filter(Boolean)
    .join(' · ');
}

const triggerLabels = { manual: 'manuellt', schedule: 'schemalagt', ldap: 'med LDAP-synken' };

function StatusBox({ status }: { status: SyncStatus | null }) {
  if (!status) {
    return (
      <Typography variant="body2" color="text.secondary">
        Ingen synk har körts ännu.
      </Typography>
    );
  }
  const when = formatDateTime(status.finishedAt);
  return (
    <Alert severity={status.ok ? 'success' : 'error'}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {status.ok ? 'Senaste synk lyckades' : 'Senaste synk misslyckades'} – {when} (
        {status.source.toUpperCase()}, {triggerLabels[status.trigger]})
      </Typography>
      {status.counts && <Typography variant="body2">{countsText(status.counts)}</Typography>}
      {status.unmatchedSample && status.unmatchedSample.length > 0 && (
        <Typography variant="body2">Utan konto, t.ex.: {status.unmatchedSample.join(', ')}</Typography>
      )}
      {status.error && <Typography variant="body2">{status.error}</Typography>}
    </Alert>
  );
}

/** Systeminställningar > Ansvarskoder: var chefernas ansvarskoder kommer ifrån */
export default function ResponsibilityCodeSettingsPage() {
  const s = useSystemSettings<ResponsibilityCodeSettings>('responsibilityCodes');
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [lifecycle, setLifecycle] = useState<string | null>(null);
  const [busy, setBusy] = useState<'test' | 'sync' | null>(null);
  const v = s.value;

  const loadStatus = useCallback(async () => {
    const res = await fetch('/api/admin/system/responsibility-codes/sync');
    if (res.ok) setStatus(((await res.json()) as { status: SyncStatus | null }).status);
  }, []);

  useEffect(() => {
    void loadStatus();
    // LDAP som källa kräver att användarsynken går mot LDAP
    void fetch('/api/admin/system/settings/directory')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { value?: { lifecycle?: string } } | null) => setLifecycle(d?.value?.lifecycle ?? null));
  }, [loadStatus]);

  const testApi = async () => {
    setBusy('test');
    s.setMessage(null);
    try {
      const res = await fetch('/api/admin/system/responsibility-codes/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: v }),
      });
      const data = (await res.json()) as { counts?: Counts; unmatchedSample?: string[]; error?: string };
      s.setMessage(
        res.ok && data.counts
          ? {
              type: 'success',
              text: `Hämtningen fungerar (inget ändrat): ${countsText(data.counts)}${
                data.unmatchedSample?.length ? `. Utan konto, t.ex.: ${data.unmatchedSample.join(', ')}` : ''
              }`,
            }
          : { type: 'error', text: data.error ?? 'Hämtningen misslyckades' }
      );
    } finally {
      setBusy(null);
    }
  };

  const syncNow = async () => {
    setBusy('sync');
    s.setMessage(null);
    try {
      const res = await fetch('/api/admin/system/responsibility-codes/sync', { method: 'POST' });
      const data = (await res.json()) as { status?: SyncStatus; error?: string };
      if (data.status) setStatus(data.status);
      if (!res.ok && data.error) s.setMessage({ type: 'error', text: data.error });
    } finally {
      setBusy(null);
    }
  };

  const text = (path: string, label: string, helper?: string, value?: string) => (
    <TextField
      label={label}
      value={value ?? ''}
      onChange={(e) => s.set(path, e.target.value)}
      error={Boolean(s.errors[path])}
      helperText={s.errors[path] ?? helper}
      autoComplete="off"
      fullWidth
      {...fallbackProps(s.meta, path)}
    />
  );

  return (
    <SettingsPage
      title="Ansvarskoder"
      description="Var chefernas ansvarskoder kommer ifrån. Synkade koder ersätter inte koder som lagts in för hand."
      loading={!v}
      meta={s.meta}
      message={s.message}
      saving={s.saving}
      onSave={() => void s.save()}
      hasSecrets
      actions={
        // Entra-synken har sina egna knappar i sektionen nedan
        v && v.source !== 'none' && v.source !== 'entra' ? (
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {v.source === 'api' && (
              <Button
                variant="outlined"
                startIcon={busy === 'test' ? <CircularProgress size={18} /> : <TestIcon />}
                onClick={() => void testApi()}
                disabled={busy !== null}
              >
                Testa hämtning
              </Button>
            )}
            <Button
              variant="outlined"
              startIcon={busy === 'sync' ? <CircularProgress size={18} /> : <SyncIcon />}
              onClick={() => void syncNow()}
              disabled={busy !== null}
            >
              Synka nu (sparade inställningar)
            </Button>
          </Box>
        ) : undefined
      }
    >
      {v && (
        <>
          <SettingsSection title="Källa">
            <RadioGroup value={v.source} onChange={(e) => s.set('source', e.target.value)}>
              <FormControlLabel value="none" control={<Radio />} label="Ingen synk – ansvarskoderna läggs in för hand" />
              <FormControlLabel value="ldap" control={<Radio />} label="LDAP – ett attribut på chefens konto, synkas med användarsynken" />
              <FormControlLabel value="api" control={<Radio />} label="API – tjänsten hämtar alla chefers koder från ert system" />
              <FormControlLabel value="entra" control={<Radio />} label="Entra – ett attribut på användaren, hämtas från Microsoft Graph" />
            </RadioGroup>
          </SettingsSection>

          {v.source === 'ldap' && (
            <SettingsSection title="LDAP">
              {lifecycle !== null && lifecycle !== 'ldap' && (
                <Alert severity="warning">
                  Användarkatalog synkar inte från LDAP. Ansvarskoder från LDAP läses i användarsynken,
                  så välj LDAP under Användarkatalog först.
                </Alert>
              )}
              {text(
                'ldap.attribute',
                'Attribut med ansvarskoder',
                'Flervärt attribut på användaren, ett värde per kod',
                v.ldap.attribute
              )}
              {text(
                'ldap.separator',
                'Avgränsare mellan kod och namn',
                'T.ex. "4000;IT-avdelningen". Värden utan avgränsare blir bara en kod.',
                v.ldap.separator
              )}
              <Typography variant="body2" color="text.secondary">
                Koderna uppdateras varje gång användarsynken körs (intervallet anges under
                Användarkatalog). Chefer matchas på kontot som synken skapar, och koder som tas bort i
                katalogen inaktiveras.
              </Typography>
            </SettingsSection>
          )}

          {v.source === 'entra' && (
            <>
              <SettingsSection title="Entra-attribut">
                {text(
                  'entra.attribute',
                  'Attribut med ansvarskoder',
                  'T.ex. department, employeeOrgData.costCenter, onPremisesExtensionAttributes.extensionAttribute1 eller extension_<app-id>_ansvarskoder',
                  v.entra.attribute
                )}
                {text(
                  'entra.listSeparator',
                  'Avgränsare mellan koder',
                  'När attributet är en text med flera koder, t.ex. "4000;IT,4100;Support". En lista (flervärd katalogutökning) delas inte.',
                  v.entra.listSeparator
                )}
                {text('entra.separator', 'Avgränsare mellan kod och namn', 'T.ex. "4000;IT-avdelningen"', v.entra.separator)}
                <Typography variant="body2" color="text.secondary">
                  Koder som tas bort i Entra inaktiveras. Koder inlagda för hand påverkas inte.
                </Typography>
              </SettingsSection>
              <EntraSyncSection />
            </>
          )}

          {v.source === 'api' && (
            <>
              <SettingsSection title="API">
                {text('api.url', 'Adress (GET)', 'Måste börja med https://', v.api.url)}
                <TextField
                  select
                  label="Autentisering"
                  value={v.api.auth}
                  onChange={(e) => s.set('api.auth', e.target.value)}
                  sx={{ maxWidth: 360 }}
                >
                  <MenuItem value="apiKey">API-nyckel i header</MenuItem>
                  <MenuItem value="oauth2">OAuth2 client credentials</MenuItem>
                </TextField>
                {v.api.auth === 'apiKey' ? (
                  <>
                    {text('api.apiKeyHeader', 'Headerns namn', undefined, v.api.apiKeyHeader)}
                    <SecretField
                      label="API-nyckel"
                      value={v.api.apiKey}
                      isSet={Boolean(s.meta?.secretsSet['api.apiKey'])}
                      error={s.errors['api.apiKey']}
                      onChange={(val) => s.set('api.apiKey', val)}
                      onClear={() => s.clearSecret('api.apiKey')}
                    />
                  </>
                ) : (
                  <>
                    {text('api.tokenUrl', 'Token-adress', 'Måste börja med https://', v.api.tokenUrl)}
                    {text('api.clientId', 'Client id', undefined, v.api.clientId)}
                    <SecretField
                      label="Client secret"
                      value={v.api.clientSecret}
                      isSet={Boolean(s.meta?.secretsSet['api.clientSecret'])}
                      error={s.errors['api.clientSecret']}
                      onChange={(val) => s.set('api.clientSecret', val)}
                      onClear={() => s.clearSecret('api.clientSecret')}
                    />
                    {text('api.scope', 'Scope (valfritt)', undefined, v.api.scope)}
                  </>
                )}
                <TextField
                  label="Egen CA (PEM, valfritt)"
                  value={v.api.caCert}
                  onChange={(e) => s.set('api.caCert', e.target.value)}
                  helperText="Om API:t har ett certifikat från en intern CA"
                  multiline
                  minRows={2}
                  maxRows={6}
                  fullWidth
                  slotProps={{ htmlInput: { sx: { fontFamily: 'monospace', fontSize: 12 } } }}
                />
                <TextField
                  label="Hämta var (minuter)"
                  type="number"
                  value={v.api.intervalMinutes}
                  onChange={(e) => s.set('api.intervalMinutes', Number(e.target.value))}
                  error={Boolean(s.errors['api.intervalMinutes'])}
                  helperText={s.errors['api.intervalMinutes'] ?? '5–1440'}
                  sx={{ maxWidth: 220 }}
                />
              </SettingsSection>

              <SettingsSection title="API-specifikation">
                <Typography variant="body2">
                  Ert system ska svara på ett <strong>GET</strong>-anrop med <strong>alla</strong> chefer och
                  deras ansvarskoder. Chefer matchas på personnummer mot konton som har personnummer
                  från användarkatalogen. Koder som inte längre finns med inaktiveras, och ett tomt svar
                  ändrar ingenting. Stora svar kan delas upp i sidor med <code>next</code>.
                </Typography>
                <Paper
                  variant="outlined"
                  component="pre"
                  sx={{ p: 2, m: 0, overflow: 'auto', fontSize: 12, fontFamily: 'monospace', bgcolor: 'action.hover' }}
                >
                  {EXAMPLE}
                </Paper>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <SpecIcon fontSize="small" color="primary" />
                  <Link href={SPEC_URL} download="ansvarskoder-v1.yaml">
                    Ladda ner OpenAPI-specifikationen (ansvarskoder-v1.yaml)
                  </Link>
                </Box>
              </SettingsSection>
            </>
          )}

          {v.source !== 'none' && v.source !== 'entra' && (
            <SettingsSection title="Status">
              <StatusBox status={status} />
            </SettingsSection>
          )}
        </>
      )}
    </SettingsPage>
  );
}
