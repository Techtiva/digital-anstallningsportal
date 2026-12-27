'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormGroup,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { formatDate } from '@/lib/format-date';
import type { EmploymentTemplate } from '@/lib/templates/db';
import { DEFAULT_TEMPLATE_GROUPS, TEMPLATE_GROUPS } from '@/lib/templates/fields';

interface CaseOption {
  id: number;
  created_by: string;
  created_at: string;
  /** Statusens namn, t.ex. Utkast eller Avslutat */
  status: string;
  employee_name: string | null;
  employment_title: string | null;
}

interface SaveTemplateDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: (template: EmploymentTemplate) => void;
  /** Ärendet mallen skapas från. Utan ID väljer användaren bland sina ärenden (senaste förvalt). */
  caseId?: string;
  /** Förslag på mallnamn när caseId är angivet */
  suggestedName?: string;
}

const caseLabel = (c: CaseOption) =>
  [
    `#${c.id}`,
    // || och inte ??: ett tomt namn ska också ersättas
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
    c.employee_name?.trim() || 'Namn saknas',
    c.employment_title,
    c.status,
    formatDate(c.created_at),
  ]
    .filter(Boolean)
    .join(' – ');

const nameFor = (c: CaseOption) =>
  [c.employee_name?.trim(), c.employment_title].filter(Boolean).join(' – ') || `Ärende #${c.id}`;

/** Sparar valda delar av ett ärende som personlig mall, t.ex. för återanställning */
export function SaveTemplateDialog({
  open,
  onClose,
  onSaved,
  caseId,
  suggestedName,
}: SaveTemplateDialogProps) {
  const { data: session } = useSession();
  const [cases, setCases] = useState<CaseOption[] | null>(null);
  const [selectedCase, setSelectedCase] = useState(caseId ?? '');
  const [name, setName] = useState(suggestedName ?? '');
  const [description, setDescription] = useState('');
  const [groups, setGroups] = useState<string[]>(DEFAULT_TEMPLATE_GROUPS);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Nollställ vid varje öppning; utan förvalt ärende hämtas användarens ärenden
  useEffect(() => {
    if (!open) return;
    setSelectedCase(caseId ?? '');
    setName(suggestedName ?? '');
    setDescription('');
    setGroups(DEFAULT_TEMPLATE_GROUPS);
    setError(null);
    if (caseId) return;

    setCases(null);
    void fetch('/api/cases')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error())))
      .then((data: { cases: CaseOption[] }) => {
        // Egna ärenden först. Förvalt är "min senaste anställning": det senaste egna ärendet som
        // inte är ett utkast (ett utkast saknar oftast uppgifterna som mallen ska ha)
        const own = data.cases.filter((c) => c.created_by === session?.user?.id);
        const list = [...own, ...data.cases.filter((c) => c.created_by !== session?.user?.id)];
        setCases(list);
        const latest = list.find((c) => c.status !== 'Utkast') ?? list[0];
        if (latest) {
          setSelectedCase(String(latest.id));
          setName(nameFor(latest));
        }
      })
      .catch(() => {
        setCases([]);
        setError('Kunde inte hämta dina ärenden');
      });
  }, [open, caseId, suggestedName, session?.user?.id]);

  const toggle = (key: string) =>
    setGroups((prev) => (prev.includes(key) ? prev.filter((g) => g !== key) : [...prev, key]));

  const handleCaseChange = (id: string) => {
    const previous = cases?.find((c) => String(c.id) === selectedCase);
    const next = cases?.find((c) => String(c.id) === id);
    // Byt bara namnförslaget om användaren inte har skrivit ett eget
    if (next && (!name || (previous && name === nameFor(previous)))) setName(nameFor(next));
    setSelectedCase(id);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caseId: selectedCase, name, description, groups }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? 'Mallen kunde inte sparas');
        return;
      }
      onSaved(data.template as EmploymentTemplate);
    } catch {
      setError('Mallen kunde inte sparas');
    } finally {
      setSaving(false);
    }
  };

  const loadingCases = !caseId && cases === null;
  const noCases = !caseId && cases?.length === 0;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Spara som mall</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}

          {loadingCases && (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
              <CircularProgress size={28} />
            </Box>
          )}
          {noCases && (
            <Alert severity="info">Du har inga ärenden att skapa en mall från ännu.</Alert>
          )}
          {!caseId && cases && cases.length > 0 && (
            <TextField
              select
              label="Från ärende"
              value={selectedCase}
              onChange={(e) => handleCaseChange(e.target.value)}
              helperText="Din senaste anställning är förvald"
              fullWidth
            >
              {cases.map((c) => (
                <MenuItem key={c.id} value={String(c.id)}>
                  {caseLabel(c)}
                </MenuItem>
              ))}
            </TextField>
          )}

          <TextField
            label="Mallnamn"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            fullWidth
            slotProps={{ htmlInput: { maxLength: 100 } }}
          />
          <TextField
            label="Beskrivning"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            fullWidth
            multiline
            minRows={2}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />

          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              Uppgifter som ska ingå
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Uppgifterna kopieras från ärendet som det ser ut nu. Mallen syns bara för dig.
            </Typography>
            <FormGroup>
              {TEMPLATE_GROUPS.map((group) => (
                <FormControlLabel
                  key={group.key}
                  control={
                    <Checkbox
                      checked={groups.includes(group.key)}
                      onChange={() => toggle(group.key)}
                    />
                  }
                  label={
                    <Box sx={{ py: 0.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {group.label}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {group.description}
                      </Typography>
                    </Box>
                  }
                />
              ))}
            </FormGroup>
          </Box>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Avbryt</Button>
        <Button
          variant="contained"
          onClick={() => void handleSave()}
          disabled={saving || !name.trim() || !selectedCase || groups.length === 0}
        >
          {saving ? 'Sparar...' : 'Spara mall'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
