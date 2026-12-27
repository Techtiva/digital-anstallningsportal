'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CloudSync as SyncIcon,
  Lan as TestIcon,
  Preview as PreviewIcon,
} from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import ScimSection from '@/components/system-settings/ScimSection';
import {
  fallbackProps,
  SecretField,
  SettingsPage,
  SettingsSection,
} from '@/components/system-settings/SettingsPage';
import { useSystemSettings } from '@/components/system-settings/useSystemSettings';
import type { DirectorySettings } from '@/lib/settings/schema';

interface SyncStatus {
  startedAt: string;
  finishedAt: string;
  ok: boolean;
  error?: string;
  trigger: 'manual' | 'schedule';
  counts?: Record<string, number>;
}

interface Preview {
  found: number;
  skipped: number;
  counts: Record<string, number>;
  samples: {
    create: { email: string; name: string; role?: string }[];
    update: { email: string; changes: string[]; role?: string }[];
    disable: string[];
    remove: string[];
  };
}

const countLabels: Record<string, string> = {
  found: 'hittade',
  skipped: 'utan e-post',
  create: 'skapas',
  created: 'skapade',
  update: 'uppdateras',
  updated: 'uppdaterade',
  returned: 'tillbaka',
  markMissing: 'markeras saknade',
  missing: 'markerade saknade',
  disable: 'inaktiveras',
  disabled: 'inaktiverade',
  remove: 'tas bort',
  deleted: 'borttagna',
  keptForHistory: 'inaktiverade i st.f. borttagna (har historik)',
};

const summary = (counts: Record<string, number>) =>
  Object.entries(counts)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${n} ${countLabels[k] ?? k}`)
    .join(', ') || 'inga ändringar';

export default function DirectorySettingsPage() {
  const s = useSystemSettings<DirectorySettings>('directory');
  const [busy, setBusy] = useState<'test' | 'preview' | 'sync' | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const v = s.value;

  const loadStatus = useCallback(async () => {
    const res = await fetch('/api/admin/system/ldap/sync');
    if (res.ok) setStatus((await res.json()).status);
  }, []);
  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const call = async (kind: 'test' | 'preview' | 'sync') => {
    setBusy(kind);
    s.setMessage(null);
    if (kind !== 'preview') setPreview(null);
    try {
      const res = await fetch(`/api/admin/system/ldap/${kind}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: v }),
      });
      const data = await res.json();
      if (!res.ok) {
        s.setMessage({ type: 'error', text: data.error ?? 'Misslyckades' });
      } else if (kind === 'test') {
        s.setMessage({ type: 'success', text: data.message });
      } else if (kind === 'preview') {
        setPreview(data);
      } else {
        setStatus(data.status);
        s.setMessage(
          data.status.ok
            ? { type: 'success', text: `Synken är klar: ${summary(data.status.counts)}` }
            : { type: 'error', text: `Synken misslyckades: ${data.status.error}` }
        );
      }
    } finally {
      setBusy(null);
    }
  };

  const text = (path: string, label: string, helper?: string) => {
    const value = path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], v);
    return (
      <TextField
        label={label}
        value={String(value ?? '')}
        onChange={(e) => s.set(path, e.target.value)}
        error={Boolean(s.errors[path])}
        helperText={s.errors[path] ?? helper}
        fullWidth
        {...fallbackProps(s.meta, path)}
      />
    );
  };

  const lines = (path: string, label: string, helper: string) => {
    const value = path
      .split('.')
      .reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], v) as string[];
    return (
      <TextField
        label={label}
        value={value.join('\n')}
        onChange={(e) => s.set(path, e.target.value.split('\n'))}
        onBlur={(e) =>
          s.set(
            path,
            e.target.value
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
          )
        }
        error={Boolean(s.errors[path])}
        helperText={s.errors[path] ?? helper}
        multiline
        minRows={2}
        fullWidth
      />
    );
  };

  const busyIcon = (kind: typeof busy, icon: React.ReactNode) =>
    busy === kind ? <CircularProgress size={18} /> : icon;

  return (
    <SettingsPage
      title="Användarkatalog"
      description="Livscykelhantering av konton: skapa, uppdatera och inaktivera konton och sätt roller från grupper, antingen genom LDAP-synk eller genom SCIM (t.ex. från Entra ID)."
      loading={!v}
      meta={s.meta}
      message={s.message}
      saving={s.saving}
      onSave={() => void s.save().then(loadStatus)}
      hasSecrets
      actions={
        v?.lifecycle === 'ldap' && (
          <>
            <Button
              variant="outlined"
              startIcon={busyIcon('test', <TestIcon />)}
              onClick={() => void call('test')}
              disabled={Boolean(busy)}
            >
              Testa anslutning
            </Button>
            <Button
              variant="outlined"
              startIcon={busyIcon('preview', <PreviewIcon />)}
              onClick={() => void call('preview')}
              disabled={Boolean(busy)}
            >
              Förhandsgranska
            </Button>
            <Button
              variant="outlined"
              startIcon={busyIcon('sync', <SyncIcon />)}
              onClick={() => void call('sync')}
              disabled={Boolean(busy)}
            >
              Synka nu (sparade inställningar)
            </Button>
          </>
        )
      }
    >
      {v && (
        <>
          <SettingsSection title="Källa">
            <RadioGroup value={v.lifecycle} onChange={(e) => s.set('lifecycle', e.target.value)}>
              <FormControlLabel
                value="none"
                control={<Radio />}
                label="Ingen – konton skapas vid första inloggning"
              />
              <FormControlLabel
                value="ldap"
                control={<Radio />}
                label="LDAP / Active Directory – appen synkar regelbundet"
              />
              <FormControlLabel
                value="scim"
                control={<Radio />}
                label="SCIM 2.0 – identitetsleverantören (t.ex. Entra ID) skickar ändringar"
              />
            </RadioGroup>
          </SettingsSection>

          {v.lifecycle === 'ldap' && (
            <>
              <SettingsSection title="Anslutning">
                {text('ldap.url', 'URL', 'ldap://värd:389 eller ldaps://värd:636')}
                <FormControlLabel
                  control={
                    <Switch
                      checked={v.ldap.startTls}
                      onChange={(e) => s.set('ldap.startTls', e.target.checked)}
                    />
                  }
                  label="StartTLS (för ldap://)"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={v.ldap.insecureSkipVerify}
                      onChange={(e) => s.set('ldap.insecureSkipVerify', e.target.checked)}
                    />
                  }
                  label="Hoppa över certifikatkontroll (bara för test)"
                />
                {text('ldap.caCert', 'Egen CA (PEM, valfri)')}
                {text('ldap.bindDn', 'Bind-DN', 'Tomt: anonym bindning')}
                <SecretField
                  label="Bind-lösenord"
                  value={v.ldap.bindPassword}
                  isSet={Boolean(s.meta?.secretsSet['ldap.bindPassword'])}
                  error={s.errors['ldap.bindPassword']}
                  onChange={(val) => s.set('ldap.bindPassword', val)}
                  onClear={() => s.clearSecret('ldap.bindPassword')}
                />
              </SettingsSection>

              <SettingsSection title="Användare">
                {text('ldap.baseDn', 'Bas-DN', 'T.ex. dc=example,dc=org')}
                {text('ldap.userFilter', 'Användarfilter')}
                {text(
                  'ldap.usernameAttr',
                  'Attribut för användarnamn',
                  'uid (OpenLDAP) eller sAMAccountName (AD)'
                )}
                {text('ldap.emailAttr', 'Attribut för e-post')}
                {text(
                  'ldap.nameAttr',
                  'Attribut för namn',
                  'Kommaseparerade; första som finns används'
                )}
                {text(
                  'ldap.guidAttr',
                  'Attribut för stabilt id',
                  'entryUUID (OpenLDAP) eller objectGUID (AD)'
                )}
                {text(
                  'ldap.personalNumberAttr',
                  'Attribut för personnummer',
                  'Krävs för att chefer ska kunna signera med BankID, t.ex. employeeNumber eller norEduPersonNIN; tomt: synkas inte'
                )}
              </SettingsSection>

              <SettingsSection title="Grupper (för roller)">
                {text(
                  'ldap.memberOfAttr',
                  'Gruppattribut på användaren',
                  'memberOf (AD); tomt: används inte'
                )}
                {text(
                  'ldap.groupBaseDn',
                  'Bas-DN för gruppsökning',
                  'T.ex. ou=Groups,dc=example,dc=org; tomt: används inte'
                )}
                {text('ldap.groupFilter', 'Gruppfilter')}
                <Typography variant="body2" color="text.secondary">
                  Vilka grupper som ger vilken roll anges under Roller &amp; grupper.
                </Typography>
              </SettingsSection>

              <SettingsSection title="Synk">
                <TextField
                  label="Intervall (minuter)"
                  type="number"
                  value={v.ldap.sync.intervalMinutes}
                  onChange={(e) => s.set('ldap.sync.intervalMinutes', Number(e.target.value))}
                  error={Boolean(s.errors['ldap.sync.intervalMinutes'])}
                  helperText={s.errors['ldap.sync.intervalMinutes'] ?? 'Minst 5'}
                  sx={{ maxWidth: 220 }}
                />
                <TextField
                  select
                  label="Vilka användare"
                  value={v.ldap.sync.mode}
                  onChange={(e) => s.set('ldap.sync.mode', e.target.value)}
                >
                  <MenuItem value="ous">Alla användare under OU:erna nedan (eller bas-DN)</MenuItem>
                  <MenuItem value="groups">Medlemmar i grupperna nedan</MenuItem>
                </TextField>
                {v.ldap.sync.mode === 'ous'
                  ? lines('ldap.sync.userOUs', 'OU:er (en per rad, valfritt)', 'Tomt: hela bas-DN')
                  : lines(
                      'ldap.sync.userGroups',
                      'Grupper (DN, en per rad)',
                      'Direkta medlemmar synkas'
                    )}
                <TextField
                  select
                  label="Konto som inte längre finns i katalogen"
                  value={v.ldap.sync.missingAction}
                  onChange={(e) => s.set('ldap.sync.missingAction', e.target.value)}
                >
                  <MenuItem value="disable">Inaktivera</MenuItem>
                  <MenuItem value="delete">Ta bort (inaktiveras om kontot har historik)</MenuItem>
                  <MenuItem value="none">Gör ingenting</MenuItem>
                </TextField>
                <TextField
                  label="Efter antal dagar"
                  type="number"
                  value={v.ldap.sync.missingDays}
                  onChange={(e) => s.set('ldap.sync.missingDays', Number(e.target.value))}
                  helperText="0: direkt vid nästa synk"
                  sx={{ maxWidth: 220 }}
                />
                <Typography variant="body2" color="text.secondary">
                  Gäller bara konton som synken skapat. Konton som fanns innan kopplas och får
                  roller, men inaktiveras aldrig av synken.
                </Typography>
              </SettingsSection>

              {preview && (
                <Alert severity="info" sx={{ mb: 2 }} onClose={() => setPreview(null)}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Förhandsgranskning: {preview.found} användare i katalogen ({preview.skipped}{' '}
                    utan e-post). En synk skulle ge: {summary(preview.counts)}.
                  </Typography>
                  {preview.samples.create.length > 0 && (
                    <Typography variant="body2">
                      Skapas:{' '}
                      {preview.samples.create
                        .map((c) => `${c.email} (${c.role ?? '–'})`)
                        .join(', ')}
                    </Typography>
                  )}
                  {preview.samples.update.length > 0 && (
                    <Typography variant="body2">
                      Uppdateras:{' '}
                      {preview.samples.update
                        .map(
                          (u) => `${u.email} (${u.role ? `roll ${u.role}` : u.changes.join(', ')})`
                        )
                        .join(', ')}
                    </Typography>
                  )}
                  {preview.samples.disable.length > 0 && (
                    <Typography variant="body2">
                      Inaktiveras: {preview.samples.disable.join(', ')}
                    </Typography>
                  )}
                  {preview.samples.remove.length > 0 && (
                    <Typography variant="body2">
                      Tas bort: {preview.samples.remove.join(', ')}
                    </Typography>
                  )}
                </Alert>
              )}

              {status && (
                <Alert severity={status.ok ? 'success' : 'warning'} sx={{ mb: 2 }}>
                  Senaste synk {new Date(status.finishedAt).toLocaleString('sv-SE')} (
                  {status.trigger === 'schedule' ? 'schemalagd' : 'manuell'}):{' '}
                  {status.ok && status.counts
                    ? summary(status.counts)
                    : `misslyckades – ${status.error}`}
                </Alert>
              )}
            </>
          )}

          {v.lifecycle === 'scim' && <ScimSection value={v} set={s.set} />}
          {v.lifecycle !== 'none' && (
            <Box sx={{ mb: 1 }}>
              <Typography variant="caption" color="text.secondary">
                Spara för att aktivera källan. Endast en källa kan vara aktiv åt gången.
              </Typography>
            </Box>
          )}
        </>
      )}
    </SettingsPage>
  );
}
