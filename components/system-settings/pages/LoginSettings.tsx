'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControlLabel,
  Radio,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  fallbackProps,
  SecretField,
  SettingsPage,
  SettingsSection,
} from '@/components/system-settings/SettingsPage';
import { useSystemSettings } from '@/components/system-settings/useSystemSettings';
import type { AuthSettings, ProviderId } from '@/lib/settings/schema';

const titles: Record<ProviderId, string> = {
  entra: 'Microsoft Entra ID',
  saml: 'SAML 2.0',
  oidc: 'OpenID Connect',
};

type TabId = ProviderId | 'ldap';
const tabs: { id: TabId; label: string }[] = [
  { id: 'entra', label: 'Entra' },
  { id: 'saml', label: 'SAML' },
  { id: 'oidc', label: 'OIDC' },
  { id: 'ldap', label: 'LDAP' },
];

function Url({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
        {value}
      </Typography>
    </Box>
  );
}

export default function LoginSettingsPage() {
  const s = useSystemSettings<AuthSettings>('auth');
  const [origin, setOrigin] = useState('');
  const [tab, setTab] = useState<TabId>('entra');
  useEffect(() => setOrigin(window.location.origin), []);
  const v = s.value;

  // Öppna förvald metod när inställningarna laddats
  const defaultProvider = v?.defaultProvider;
  useEffect(() => {
    if (defaultProvider) setTab(defaultProvider);
  }, [defaultProvider]);

  const hasErrors = (id: TabId) => Object.keys(s.errors).some((k) => k.startsWith(`${id}.`));
  // Misslyckas sparandet på ett fält i en annan flik: visa den fliken
  const errorKeys = Object.keys(s.errors).join();
  useEffect(() => {
    const withErrors = tabs.find((t) =>
      Object.keys(s.errors).some((k) => k.startsWith(`${t.id}.`))
    );
    if (withErrors) setTab(withErrors.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bara när felen ändras
  }, [errorKeys]);

  const tabLabel = (t: { id: TabId; label: string }) => {
    const provider = t.id !== 'ldap' ? v?.[t.id] : null;
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <span>{t.label}</span>
        {provider?.enabled && (
          <Chip
            size="small"
            color={v?.defaultProvider === t.id ? 'primary' : 'success'}
            label={v?.defaultProvider === t.id ? 'Förvald' : 'Aktiv'}
            sx={{ height: 20 }}
          />
        )}
        {hasErrors(t.id) && <Chip size="small" color="error" label="Fel" sx={{ height: 20 }} />}
      </Box>
    );
  };

  const field = (path: string, label: string, helper?: string, multiline = false) => {
    const [section, key] = path.split('.') as [ProviderId, string];
    const value = v ? String((v[section] as Record<string, unknown>)[key] ?? '') : '';
    return (
      <TextField
        label={label}
        value={value}
        onChange={(e) => s.set(path, e.target.value)}
        error={Boolean(s.errors[path])}
        helperText={s.errors[path] ?? helper}
        multiline={multiline}
        minRows={multiline ? 3 : undefined}
        fullWidth
        {...fallbackProps(s.meta, path)}
      />
    );
  };

  const secret = (path: string, label: string, multiline = false) => (
    <SecretField
      label={label}
      value={
        v
          ? String(
              path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], v) ?? ''
            )
          : ''
      }
      isSet={Boolean(s.meta?.secretsSet[path])}
      error={s.errors[path]}
      onChange={(val) => s.set(path, val)}
      onClear={() => s.clearSecret(path)}
      multiline={multiline}
    />
  );

  const header = (id: ProviderId) =>
    v && (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <FormControlLabel
          control={
            <Switch
              checked={v[id].enabled}
              onChange={(e) => s.set(`${id}.enabled`, e.target.checked)}
            />
          }
          label="Aktiv"
        />
        <FormControlLabel
          control={
            <Radio
              checked={v.defaultProvider === id}
              onChange={() => s.set('defaultProvider', id)}
            />
          }
          label="Förvald på inloggningssidan"
        />
        {v.defaultProvider === id && <Chip size="small" color="primary" label="Förvald" />}
      </Box>
    );

  return (
    <SettingsPage
      title="Inloggning"
      description="Vilka inloggningsmetoder som finns på inloggningssidan. Ändringar gäller direkt, utan omstart."
      loading={!v}
      meta={s.meta}
      message={s.message}
      saving={s.saving}
      onSave={() => void s.save()}
      hasSecrets
    >
      {v && (
        <>
          {s.errors.defaultProvider && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {s.errors.defaultProvider}
            </Alert>
          )}

          <Tabs
            value={tab}
            onChange={(_e, value: TabId) => setTab(value)}
            variant="scrollable"
            sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
          >
            {tabs.map((t) => (
              <Tab key={t.id} value={t.id} label={tabLabel(t)} sx={{ textTransform: 'none' }} />
            ))}
          </Tabs>

          {tab === 'entra' && (
            <SettingsSection title={titles.entra}>
              {header('entra')}
              {field('entra.displayName', 'Visningsnamn', 'Visas som "Logga in med …"')}
              {field('entra.tenantId', 'Katalog-id (tenant)')}
              {field('entra.clientId', 'Program-id (client)')}
              {secret('entra.clientSecret', 'Klienthemlighet')}
              {field(
                'entra.groupsClaim',
                'Gruppanspråk',
                'Anspråket med gruppernas objekt-id; kräver "groups claim" i appregistreringen'
              )}
              <Url
                label="Omdirigerings-URI att registrera i Entra"
                value={`${origin}/api/auth/callback/azure-ad`}
              />
            </SettingsSection>
          )}

          {tab === 'saml' && (
            <SettingsSection title={titles.saml}>
              {header('saml')}
              {field('saml.displayName', 'Visningsnamn')}
              {field(
                'saml.entryPoint',
                'IdP:ns SSO-URL',
                'T.ex. https://idp.example.com/realms/apps/protocol/saml'
              )}
              {field(
                'saml.idpIssuer',
                'IdP:ns entityID',
                'Kontrolleras mot Issuer i svaret (rekommenderas)'
              )}
              {field(
                'saml.idpCert',
                'IdP:ns signeringscertifikat',
                'PEM eller base64 utan rubriker',
                true
              )}
              {field(
                'saml.spEntityId',
                'Appens entityID (valfritt)',
                'Tomt: metadata-URL:en nedan'
              )}
              {field(
                'saml.attrEmail',
                'Attribut för e-post',
                'Kommaseparerade; första som finns används'
              )}
              {field('saml.attrFirstName', 'Attribut för förnamn')}
              {field('saml.attrLastName', 'Attribut för efternamn')}
              {field('saml.attrDisplayName', 'Attribut för visningsnamn')}
              {field(
                'saml.attrGroups',
                'Attribut för grupper',
                'Används för rolltilldelning (Roller & grupper)'
              )}
              {secret('saml.signingKey', 'Nyckel för signerade AuthnRequests (valfri, PEM)', true)}
              {field(
                'saml.signingCert',
                'Certifikat för signerade AuthnRequests (PEM)',
                undefined,
                true
              )}
              <Url
                label="SP-metadata att registrera i IdP:n"
                value={`${origin}/api/auth/saml/metadata`}
              />
              <Url label="Assertion Consumer Service (ACS)" value={`${origin}/api/auth/saml/acs`} />
            </SettingsSection>
          )}

          {tab === 'oidc' && (
            <SettingsSection title={titles.oidc}>
              {header('oidc')}
              {field('oidc.displayName', 'Visningsnamn')}
              {field('oidc.issuer', 'Issuer', 'T.ex. https://idp.example.com/realms/apps')}
              {field('oidc.clientId', 'Klient-id')}
              {secret('oidc.clientSecret', 'Klienthemlighet')}
              {field('oidc.scopes', 'Scopes')}
              {field('oidc.groupsClaim', 'Gruppanspråk')}
              <Url
                label="Omdirigerings-URI att registrera hos IdP:n"
                value={`${origin}/api/auth/callback/oidc`}
              />
            </SettingsSection>
          )}

          {tab === 'ldap' && (
            <SettingsSection title="LDAP / Active Directory">
              <Typography variant="body2">
                LDAP används för livscykelhantering av konton: appen synkar användare och grupper
                från katalogen, skapar och inaktiverar konton och sätter roller från grupper. Själva
                inloggningen sker med Entra, SAML eller OIDC, så att appen aldrig hanterar
                katalogens lösenord.
              </Typography>
              <Box>
                <Button component={Link} href="/admin/system/directory" variant="outlined">
                  Konfigurera LDAP under Användarkatalog
                </Button>
              </Box>
            </SettingsSection>
          )}
        </>
      )}
    </SettingsPage>
  );
}
