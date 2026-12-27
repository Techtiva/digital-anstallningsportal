'use client';

import { Box, Paper, TextField, Typography } from '@mui/material';
import {
  fallbackProps,
  SettingsPage,
  SettingsSection,
} from '@/components/system-settings/SettingsPage';
import { useSystemSettings } from '@/components/system-settings/useSystemSettings';
import type { SigningTextSettings } from '@/lib/settings/schema';

const PLACEHOLDERS: [string, string][] = [
  ['{namn}', 'Arbetstagarens namn'],
  ['{befattning}', 'Befattning'],
  ['{enhet}', 'Enhet, t.ex. 1000 - Kommunledning'],
  ['{anställningsform}', 'Anställningsform'],
  ['{startdatum}', 'Tillträdesdag'],
  ['{ärende}', 'Ärendenummer'],
];

const SAMPLE: Record<string, string> = {
  namn: 'Anna Andersson',
  befattning: 'Handläggare',
  enhet: '1000 - Kommunledning',
  anställningsform: 'Tillsvidareanställning',
  startdatum: '1 december 2026',
  ärende: '10',
};

const fill = (text: string) =>
  text.replace(/\{([a-zåäö]+)\}/gi, (match, key: string) => SAMPLE[key.toLowerCase()] ?? match);

/** Ungefär som i BankID-appen: *fet* och rubriker */
function Preview({ title, text }: { title: string; text: string }) {
  const parts = fill(text).split(/(\*[^*]+\*)/g);
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="caption" color="text.secondary">
        {title}
      </Typography>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mt: 0.5 }}>
        Anställningsavtal, ärende #10
      </Typography>
      <Typography variant="body2">
        {parts.map((p, i) =>
          p.startsWith('*') && p.endsWith('*') ? <strong key={i}>{p.slice(1, -1)}</strong> : <span key={i}>{p}</span>
        )}
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
        Därefter: Arbetstagare, Anställning, Lön och Villkor, och sist dokumentets kontrollsumma.
      </Typography>
    </Paper>
  );
}

/** Systeminställningar > Signering: texten i BankID-appen när chef och arbetstagare signerar */
export default function SigningSettingsPage() {
  const s = useSystemSettings<SigningTextSettings>('signing');
  const v = s.value;
  // || och inte ??: ett tomt fält betyder standardtexten
  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
  const effective = (field: keyof SigningTextSettings) => v?.[field] || s.meta?.fallbacks[field] || '';

  return (
    <SettingsPage
      title="Signering"
      description="Inledningen som visas i BankID-appen när chefen och arbetstagaren signerar. Villkoren i anställningen läggs alltid till efter inledningen."
      loading={!v}
      meta={s.meta}
      message={s.message}
      saving={s.saving}
      onSave={() => void s.save()}
    >
      {v && (
        <>
          <SettingsSection title="Inledning">
            <TextField
              label="Chef"
              value={v.managerText}
              onChange={(e) => s.set('managerText', e.target.value)}
              error={Boolean(s.errors.managerText)}
              helperText={s.errors.managerText ?? 'Tomt: standardtexten (visas som platshållare)'}
              multiline
              minRows={2}
              fullWidth
              {...fallbackProps(s.meta, 'managerText')}
            />
            <TextField
              label="Arbetstagare"
              value={v.employeeText}
              onChange={(e) => s.set('employeeText', e.target.value)}
              error={Boolean(s.errors.employeeText)}
              helperText={s.errors.employeeText ?? 'Tomt: standardtexten (visas som platshållare)'}
              multiline
              minRows={2}
              fullWidth
              {...fallbackProps(s.meta, 'employeeText')}
            />
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                Platshållare
              </Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, rowGap: 0.25 }}>
                {PLACEHOLDERS.map(([key, label]) => (
                  <Box key={key} sx={{ display: 'contents' }}>
                    <Typography variant="body2" component="code" sx={{ fontFamily: 'monospace' }}>
                      {key}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {label}
                    </Typography>
                  </Box>
                ))}
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                *text* blir fetstil i BankID-appen.
              </Typography>
            </Box>
          </SettingsSection>
          <SettingsSection title="Förhandsvisning">
            <Preview title="Chefen ser" text={effective('managerText')} />
            <Preview title="Arbetstagaren ser" text={effective('employeeText')} />
          </SettingsSection>
        </>
      )}
    </SettingsPage>
  );
}
