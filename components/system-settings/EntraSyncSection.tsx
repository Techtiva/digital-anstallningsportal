'use client';

import { useCallback, useEffect, useState } from 'react';
import { Preview as PreviewIcon, Sync as SyncIcon } from '@mui/icons-material';
import { Alert, Box, Button, CircularProgress, TextField, Typography } from '@mui/material';
import { SettingsSection } from '@/components/system-settings/SettingsPage';
import { useSystemSettings } from '@/components/system-settings/useSystemSettings';
import { formatDateTime } from '@/lib/format-date';
import type { EntraSyncSettings } from '@/lib/settings/schema';

interface Counts {
  users: number;
  matched: number;
  phonesUpdated?: number;
  codes?: { inserted: number; updated: number; deactivated: number };
}

interface Status {
  finishedAt: string;
  ok: boolean;
  error?: string;
  trigger: 'manual' | 'schedule';
  counts?: Counts;
}

function countsText(c: Counts): string {
  return [
    `${c.users} användare i Entra, ${c.matched} matchade konton här`,
    c.phonesUpdated !== undefined && `${c.phonesUpdated} telefonnummer ändrade`,
    c.codes && `ansvarskoder: ${c.codes.inserted} nya, ${c.codes.updated} ändrade, ${c.codes.deactivated} inaktiverade`,
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Den gemensamma Entra-synken (Microsoft Graph) av telefonnummer och ansvarskoder. Visas på båda
 * sidorna; intervallet sparas för sig (sektionen entraSync).
 */
export default function EntraSyncSection() {
  const s = useSystemSettings<EntraSyncSettings>('entraSync');
  const [status, setStatus] = useState<Status | null>(null);
  const [result, setResult] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<'preview' | 'sync' | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/system/entra-sync');
    if (res.ok) setStatus(((await res.json()) as { status: Status | null }).status);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (preview: boolean) => {
    setBusy(preview ? 'preview' : 'sync');
    setResult(null);
    try {
      const res = await fetch('/api/admin/system/entra-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preview }),
      });
      const data = (await res.json()) as { counts?: Counts; status?: Status; error?: string };
      if (data.status) setStatus(data.status);
      if (preview) {
        setResult(
          data.counts
            ? { type: 'success', text: `Förhandsgranskning (inget ändrat): ${countsText(data.counts)}` }
            : { type: 'error', text: data.error ?? 'Misslyckades' }
        );
      } else if (!res.ok && data.error) setResult({ type: 'error', text: data.error });
    } finally {
      setBusy(null);
    }
  };

  return (
    <SettingsSection title="Entra (Microsoft Graph)">
      <Typography variant="body2" color="text.secondary">
        Hämtar från Entra med appregistreringen under Inloggning → Entra (tenant, klient-id och
        hemlighet; metoden behöver inte vara påslagen för inloggning). Appen behöver
        programbehörigheten <strong>User.Read.All</strong> med administratörsmedgivande. Konton matchas
        på Entra-objekt-id och annars på e-post; synken skapar inga konton. Spara sidan innan du
        förhandsgranskar eller synkar.
      </Typography>
      {s.value && (
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
          <TextField
            label="Synka var (minuter)"
            type="number"
            size="small"
            value={s.value.intervalMinutes}
            onChange={(e) => s.set('intervalMinutes', Number(e.target.value))}
            error={Boolean(s.errors.intervalMinutes)}
            helperText={s.errors.intervalMinutes ?? 'Gäller både telefonnummer och ansvarskoder'}
            sx={{ maxWidth: 220 }}
          />
          <Button onClick={() => void s.save()} disabled={s.saving} sx={{ mt: 0.5 }}>
            Spara intervall
          </Button>
        </Box>
      )}
      {s.message && <Alert severity={s.message.type}>{s.message.text}</Alert>}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button
          variant="outlined"
          startIcon={busy === 'preview' ? <CircularProgress size={18} /> : <PreviewIcon />}
          onClick={() => void run(true)}
          disabled={busy !== null}
        >
          Förhandsgranska
        </Button>
        <Button
          variant="outlined"
          startIcon={busy === 'sync' ? <CircularProgress size={18} /> : <SyncIcon />}
          onClick={() => void run(false)}
          disabled={busy !== null}
        >
          Synka nu
        </Button>
      </Box>
      {result && <Alert severity={result.type}>{result.text}</Alert>}
      {status ? (
        <Alert severity={status.ok ? 'success' : 'error'}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {status.ok ? 'Senaste Entra-synk lyckades' : 'Senaste Entra-synk misslyckades'} –{' '}
            {formatDateTime(status.finishedAt)} (
            {status.trigger === 'manual' ? 'manuellt' : 'schemalagt'})
          </Typography>
          {status.counts && <Typography variant="body2">{countsText(status.counts)}</Typography>}
          {status.error && <Typography variant="body2">{status.error}</Typography>}
        </Alert>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Ingen Entra-synk har körts ännu.
        </Typography>
      )}
    </SettingsSection>
  );
}
