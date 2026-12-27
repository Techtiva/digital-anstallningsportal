'use client';

import { useState } from 'react';
import { PersonAdd as PersonAddIcon, SupervisorAccount as ManagerIcon } from '@mui/icons-material';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import { formatDate } from '@/lib/format-date';

export interface SignerInfo {
  id: string;
  name: string;
  email: string;
  hasPersonalNumber: boolean;
}

export interface CaseSignersResponse {
  designated: SignerInfo | null;
  second: SignerInfo | null;
  secondSetBy: string | null;
  secondSetAt: string | null;
  managerSigned: boolean;
  canSign: boolean;
  canManageLink: boolean;
  missingPersonalNumber: boolean;
  canChange: boolean;
  candidates: SignerInfo[];
}

function Signer({ label, signer, note }: { label: string; signer: SignerInfo | null; note?: string }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', py: 0.5 }}>
      <Typography variant="body2" color="text.secondary" sx={{ minWidth: 110 }}>
        {label}
      </Typography>
      {signer ? (
        <>
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {signer.name}
          </Typography>
          {!signer.hasPersonalNumber && (
            <Chip size="small" color="warning" variant="outlined" label="Saknar personnummer" />
          )}
          {note && (
            <Typography variant="caption" color="text.secondary">
              {note}
            </Typography>
          )}
        </>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Ingen
        </Typography>
      )}
    </Box>
  );
}

/**
 * Vem som får signera som chef: den utsedda chefen eller en andra chef. HR, SystemAdmin och den
 * utsedda chefen kan lägga till en andra chef om den utsedda inte kan signera.
 */
export default function ManagerSigners({
  caseId,
  signers,
  onChanged,
}: {
  caseId: string;
  signers: CaseSignersResponse;
  onChanged: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<SignerInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (secondManagerId: string | null) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/cases/${caseId}/signers`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secondManagerId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Kunde inte spara');
        return;
      }
      setOpen(false);
      onChanged(data.message as string);
    } finally {
      setSaving(false);
    }
  };

  const options = signers.candidates.filter((c) => c.id !== signers.designated?.id);
  const setNote =
    signers.second && signers.secondSetBy
      ? `tillagd av ${signers.secondSetBy}${signers.secondSetAt ? ` ${formatDate(signers.secondSetAt)}` : ''}`
      : undefined;

  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <ManagerIcon fontSize="small" color="primary" />
        <Typography variant="subtitle1" sx={{ fontWeight: 600, flexGrow: 1 }}>
          Signerar som chef
        </Typography>
        {signers.canChange && (
          <Button
            size="small"
            startIcon={<PersonAddIcon />}
            onClick={() => {
              setSelected(signers.second);
              setError(null);
              setOpen(true);
            }}
          >
            {signers.second ? 'Byt andra chef' : 'Lägg till andra chef'}
          </Button>
        )}
      </Box>
      <Signer label="Utsedd chef" signer={signers.designated} />
      <Signer label="Andra chef" signer={signers.second} note={setNote} />
      {!signers.managerSigned && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          Bara den utsedda chefen eller den andra chefen kan signera, med BankID på sitt eget personnummer.
        </Typography>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Andra chef</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
          <Typography variant="body2" color="text.secondary">
            Om {signers.designated?.name ?? 'den utsedda chefen'} inte kan signera kan en annan chef
            göra det med sitt BankID. Ändringen loggas i ärendets historik och personen meddelas.
          </Typography>
          <Autocomplete
            options={options}
            value={selected}
            onChange={(_, value) => setSelected(value)}
            getOptionLabel={(o) => `${o.name} (${o.email})`}
            getOptionDisabled={(o) => !o.hasPersonalNumber}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            renderOption={(props, o) => {
              const { key, ...rest } = props;
              return (
                <li key={key} {...rest}>
                  <Box>
                    <Typography variant="body2">{o.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {o.email}
                      {!o.hasPersonalNumber && ' – saknar personnummer, kan inte signera'}
                    </Typography>
                  </Box>
                </li>
              );
            }}
            renderInput={(params) => <TextField {...params} label="Chef som får signera" autoFocus />}
          />
          {error && <Alert severity="error">{error}</Alert>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, justifyContent: 'space-between' }}>
          <Box>
            {signers.second && (
              <Button color="error" onClick={() => void save(null)} disabled={saving}>
                Ta bort andra chef
              </Button>
            )}
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button onClick={() => setOpen(false)}>Avbryt</Button>
            <Button
              variant="contained"
              onClick={() => selected && void save(selected.id)}
              disabled={saving || !selected || selected.id === signers.second?.id}
            >
              Spara
            </Button>
          </Box>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
