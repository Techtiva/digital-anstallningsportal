'use client';

import { useEffect, useState } from 'react';
import { Alert, FormControlLabel, MenuItem, Radio, RadioGroup, TextField, Typography } from '@mui/material';
import EntraSyncSection from '@/components/system-settings/EntraSyncSection';
import { fallbackProps, SettingsPage, SettingsSection } from '@/components/system-settings/SettingsPage';
import { useSystemSettings } from '@/components/system-settings/useSystemSettings';
import type { AttributeSyncSettings } from '@/lib/settings/schema';

/** Systeminställningar > Telefonnummer: var användarnas (chefernas) telefonnummer kommer ifrån */
export default function PhoneSettingsPage() {
  const s = useSystemSettings<AttributeSyncSettings>('attributeSync');
  const [lifecycle, setLifecycle] = useState<string | null>(null);
  const v = s.value;

  useEffect(() => {
    void fetch('/api/admin/system/settings/directory')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { value?: { lifecycle?: string } } | null) => setLifecycle(d?.value?.lifecycle ?? null));
  }, []);

  return (
    <SettingsPage
      title="Telefonnummer"
      description="Användarnas telefonnummer, som visas som chefens/rekryterarens telefon i ärendena."
      loading={!v}
      meta={s.meta}
      message={s.message}
      saving={s.saving}
      onSave={() => void s.save()}
    >
      {v && (
        <>
          <SettingsSection title="Källa">
            <RadioGroup value={v.phone.source} onChange={(e) => s.set('phone.source', e.target.value)}>
              <FormControlLabel value="none" control={<Radio />} label="Ingen synk" />
              <FormControlLabel value="ldap" control={<Radio />} label="LDAP – attribut på användaren, synkas med användarsynken" />
              <FormControlLabel value="entra" control={<Radio />} label="Entra – hämtas från Microsoft Graph" />
            </RadioGroup>
          </SettingsSection>

          {v.phone.source === 'ldap' && (
            <SettingsSection title="LDAP">
              {lifecycle !== null && lifecycle !== 'ldap' && (
                <Alert severity="warning">
                  Användarkatalog synkar inte från LDAP. Telefonnumret läses i användarsynken, så välj
                  LDAP under Användarkatalog först.
                </Alert>
              )}
              <TextField
                label="Attribut för telefonnummer"
                value={v.phone.ldapAttribute}
                onChange={(e) => s.set('phone.ldapAttribute', e.target.value)}
                helperText="Kommaseparerade; första som har ett värde används"
                fullWidth
                {...fallbackProps(s.meta, 'phone.ldapAttribute')}
              />
              <Typography variant="body2" color="text.secondary">
                Uppdateras varje gång användarsynken körs. Saknas attributet i katalogen töms numret.
              </Typography>
            </SettingsSection>
          )}

          {v.phone.source === 'entra' && (
            <>
              <SettingsSection title="Entra-attribut">
                <TextField
                  select
                  label="Telefonnummer från"
                  value={v.phone.entraAttribute}
                  onChange={(e) => s.set('phone.entraAttribute', e.target.value)}
                  sx={{ maxWidth: 360 }}
                >
                  <MenuItem value="businessPhones">Arbetstelefon (businessPhones)</MenuItem>
                  <MenuItem value="mobilePhone">Mobiltelefon (mobilePhone)</MenuItem>
                </TextField>
              </SettingsSection>
              <EntraSyncSection />
            </>
          )}
        </>
      )}
    </SettingsPage>
  );
}
