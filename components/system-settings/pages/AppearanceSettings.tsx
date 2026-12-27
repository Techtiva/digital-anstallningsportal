'use client';

import { useRouter } from 'next/navigation';
import { Box, Button, Paper, TextField, Typography } from '@mui/material';
import { useBranding } from '@/components/brand/BrandingProvider';
import { LogoMark } from '@/components/brand/Logo';
import {
  fallbackProps,
  SettingsPage,
  SettingsSection,
} from '@/components/system-settings/SettingsPage';
import { useSystemSettings } from '@/components/system-settings/useSystemSettings';
import type { BrandingSettings } from '@/lib/settings/schema';

const defaults = { primaryColor: '#1b4d7a', secondaryColor: '#f2a33a' };

function ColorField({
  label,
  value,
  error,
  helper,
  onChange,
}: {
  label: string;
  value: string;
  error?: string;
  helper: string;
  onChange: (value: string) => void;
}) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <Box
        component="input"
        type="color"
        value={value}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
        aria-label={label}
        sx={{
          width: 56,
          height: 40,
          p: 0.25,
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
          cursor: 'pointer',
          bgcolor: 'transparent',
        }}
      />
      <TextField
        label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={Boolean(error)}
        helperText={error ?? helper}
        sx={{ maxWidth: 220 }}
      />
    </Box>
  );
}

/** Förhandsvisning av appbaren med de valda (osparade) värdena */
function Preview({ value }: { value: BrandingSettings }) {
  const saved = useBranding();
  const name = value.appName || saved.appName;
  const tagline = value.tagline || saved.tagline;
  return (
    <Paper variant="outlined" sx={{ overflow: 'hidden', mb: 2 }}>
      <Box
        sx={{
          bgcolor: value.primaryColor,
          color: '#fff',
          px: 2,
          py: 1.5,
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
        }}
      >
        <LogoMark size={36} primary={value.primaryColor} secondary={value.secondaryColor} />
        <Box sx={{ lineHeight: 1 }}>
          <Typography sx={{ fontWeight: 800, fontSize: 18, lineHeight: 1.1, color: 'inherit' }}>
            {name}
          </Typography>
          {tagline && (
            <Typography sx={{ fontSize: 11, opacity: 0.8, color: 'inherit' }}>{tagline}</Typography>
          )}
        </Box>
      </Box>
      <Box sx={{ p: 2, display: 'flex', gap: 1.5, alignItems: 'center' }}>
        <Button
          variant="contained"
          sx={{ bgcolor: value.primaryColor, '&:hover': { bgcolor: value.primaryColor } }}
        >
          Knapp
        </Button>
        <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: value.secondaryColor }} />
        <Typography variant="body2" color="text.secondary">
          Förhandsvisning – sparas först när du trycker Spara
        </Typography>
      </Box>
    </Paper>
  );
}

/** Systeminställningar > Utseende: tjänstens namn, undertext och färger */
export default function AppearanceSettings() {
  const s = useSystemSettings<BrandingSettings>('branding');
  const router = useRouter();
  const v = s.value;

  const save = async () => {
    await s.save();
    // Namn och färger läses i rotlayouten på servern; rendera om så att de gäller direkt
    router.refresh();
  };

  return (
    <SettingsPage
      title="Utseende"
      description="Tjänstens namn och färger. Gäller alla användare direkt när du sparar."
      loading={!v}
      meta={s.meta}
      message={s.message}
      saving={s.saving}
      onSave={() => void save()}
      actions={
        v && (
          <Button
            onClick={() => {
              s.set('primaryColor', defaults.primaryColor);
              s.set('secondaryColor', defaults.secondaryColor);
            }}
          >
            Återställ standardfärger
          </Button>
        )
      }
    >
      {v && (
        <>
          <Preview value={v} />
          <SettingsSection title="Namn">
            <TextField
              label="Tjänstens namn"
              value={v.appName}
              onChange={(e) => s.set('appName', e.target.value)}
              error={Boolean(s.errors.appName)}
              helperText={
                s.errors.appName ?? 'Visas i appbaren, på inloggningssidan och i webbläsarens flik'
              }
              fullWidth
              {...fallbackProps(s.meta, 'appName')}
            />
            <TextField
              label="Undertext"
              value={v.tagline}
              onChange={(e) => s.set('tagline', e.target.value)}
              error={Boolean(s.errors.tagline)}
              helperText={s.errors.tagline}
              fullWidth
              {...fallbackProps(s.meta, 'tagline')}
            />
          </SettingsSection>
          <SettingsSection title="Färger">
            <ColorField
              label="Huvudfärg"
              value={v.primaryColor}
              error={s.errors.primaryColor}
              helper="Appbar, knappar och länkar"
              onChange={(val) => s.set('primaryColor', val)}
            />
            <ColorField
              label="Accentfärg"
              value={v.secondaryColor}
              error={s.errors.secondaryColor}
              helper="Loggans sol och markeringar"
              onChange={(val) => s.set('secondaryColor', val)}
            />
            <Typography variant="body2" color="text.secondary">
              I mörkt läge används automatiskt en ljusare variant av färgerna för bättre kontrast.
            </Typography>
          </SettingsSection>
        </>
      )}
    </SettingsPage>
  );
}
