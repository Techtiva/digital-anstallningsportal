'use client';

import { Delete as DeleteIcon, Save as SaveIcon } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  InputAdornment,
  Paper,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import type { SettingsMeta } from './useSystemSettings';

interface SettingsPageProps {
  title: string;
  description: string;
  loading: boolean;
  meta: SettingsMeta | null;
  message: { type: 'success' | 'error'; text: string } | null;
  saving: boolean;
  onSave: () => void;
  /** Visa varning om hemligheter inte kan sparas (området har hemliga fält) */
  hasSecrets?: boolean;
  children: React.ReactNode;
  actions?: React.ReactNode;
}

/** Ram för en sida i Systeminställningar: rubrik, status, meddelanden och spara-knapp */
export function SettingsPage({
  title,
  description,
  loading,
  meta,
  message,
  saving,
  onSave,
  hasSecrets,
  children,
  actions,
}: SettingsPageProps) {
  return (
    <Box sx={{ maxWidth: 820 }}>
      <Typography variant="h5" sx={{ fontWeight: 600, mb: 0.5 }}>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        {description}
      </Typography>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          {hasSecrets && meta && !meta.canStoreSecrets && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              Servern saknar SETTINGS_ENCRYPTION_KEY. Hemligheter (lösenord, klienthemligheter) kan
              inte sparas förrän den är satt i miljön.
            </Alert>
          )}
          {children}
          {message && (
            <Alert severity={message.type} sx={{ mt: 2 }}>
              {message.text}
            </Alert>
          )}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 3, flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              startIcon={saving ? <CircularProgress size={18} /> : <SaveIcon />}
              onClick={onSave}
              disabled={saving}
            >
              Spara
            </Button>
            {actions}
            {meta?.updatedAt && (
              <Typography variant="caption" color="text.secondary">
                Senast sparad {new Date(meta.updatedAt).toLocaleString('sv-SE')}
              </Typography>
            )}
          </Box>
        </>
      )}
    </Box>
  );
}

export function SettingsSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: 3, mb: 2 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
        {title}
      </Typography>
      <Box sx={{ display: 'grid', gap: 2 }}>{children}</Box>
    </Paper>
  );
}

/**
 * Platshållare för ett textfält med reservvärde: visar värdet servern använder när fältet är tomt.
 * Etiketten hålls uppe så att platshållaren syns utan att fältet har fokus.
 */
export function fallbackProps(meta: SettingsMeta | null, path: string) {
  const fallback = meta?.fallbacks[path];
  return fallback ? { placeholder: fallback, slotProps: { inputLabel: { shrink: true } } } : {};
}

// Visas i fältet när en hemlighet är sparad; själva värdet lämnar aldrig servern
const SECRET_MASK = '******************';

/**
 * Fält för en hemlighet. En sparad hemlighet visas som asterisker; fältet är tomt bara när inget
 * är sparat. Skriver man ett nytt värde ersätts det sparade, tömmer man fältet behålls det.
 */
export function SecretField({
  label,
  value,
  isSet,
  error,
  onChange,
  onClear,
  multiline,
}: {
  label: string;
  value: string;
  isSet: boolean;
  error?: string;
  onChange: (value: string) => void;
  onClear: () => void;
  multiline?: boolean;
}) {
  const showMask = isSet && value === '';

  const handleChange = (next: string) => {
    // Bara (delar av) masken kvar: inget nytt värde, det sparade behålls
    if (/^\**$/.test(next)) onChange('');
    // Inskrivet efter masken: ta bara med det nya
    else if (next.startsWith(SECRET_MASK)) onChange(next.slice(SECRET_MASK.length));
    else onChange(next);
  };

  return (
    <TextField
      label={label}
      // Masken visas som asterisker; ett nytt värde döljs som ett vanligt lösenord
      type={multiline || showMask ? 'text' : 'password'}
      value={showMask ? SECRET_MASK : value}
      onFocus={(e) => showMask && e.target.select()}
      onChange={(e) => handleChange(e.target.value)}
      error={Boolean(error)}
      helperText={error ?? (isSet ? 'Sparad. Skriv ett nytt värde för att byta.' : 'Inte satt')}
      autoComplete="new-password"
      multiline={multiline}
      minRows={multiline ? 3 : undefined}
      fullWidth
      slotProps={{
        input: {
          endAdornment: isSet ? (
            <InputAdornment position="end">
              <Tooltip title="Ta bort sparat värde (när du sparar)">
                <IconButton onClick={onClear} edge="end" aria-label={`Ta bort ${label}`}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </InputAdornment>
          ) : undefined,
        },
      }}
    />
  );
}
