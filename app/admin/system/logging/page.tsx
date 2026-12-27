'use client';

import { MenuItem, TextField } from '@mui/material';
import { SettingsPage, SettingsSection } from '@/components/system-settings/SettingsPage';
import { useSystemSettings } from '@/components/system-settings/useSystemSettings';
import type { LoggingSettings } from '@/lib/settings/schema';

const levels = [
  { value: 'trace', label: 'trace – allt, mycket detaljerat' },
  { value: 'debug', label: 'debug – felsökning' },
  { value: 'info', label: 'info – normal drift (standard)' },
  { value: 'warn', label: 'warn – varningar och fel' },
  { value: 'error', label: 'error – endast fel' },
  { value: 'fatal', label: 'fatal – endast kritiska fel' },
];

export default function LoggingSettingsPage() {
  const s = useSystemSettings<LoggingSettings>('logging');
  return (
    <SettingsPage
      title="Loggning"
      description="Hur mycket servern loggar. Ändringen gäller alla instanser inom några sekunder, utan omstart."
      loading={!s.value}
      meta={s.meta}
      message={s.message}
      saving={s.saving}
      onSave={() => void s.save()}
    >
      {s.value && (
        <SettingsSection title="Loggnivå">
          <TextField
            select
            label="Nivå"
            value={s.value.level}
            onChange={(e) => s.set('level', e.target.value)}
            sx={{ maxWidth: 400 }}
          >
            {levels.map((l) => (
              <MenuItem key={l.value} value={l.value}>
                {l.label}
              </MenuItem>
            ))}
          </TextField>
        </SettingsSection>
      )}
    </SettingsPage>
  );
}
