'use client';

import { useCallback, useEffect, useState } from 'react';
import { Add as AddIcon, Delete as DeleteIcon } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItemButton,
  Tooltip,
  Typography,
} from '@mui/material';
import { useConfirm } from '@/components/common';
import { formatDate } from '@/lib/format-date';
import type { EmploymentTemplate } from '@/lib/templates/db';
import { groupLabels } from '@/lib/templates/fields';
import { SaveTemplateDialog } from './SaveTemplateDialog';

interface UseTemplateDialogProps {
  open: boolean;
  onClose: () => void;
  onApply: (template: EmploymentTemplate) => void;
}

/** Väljer en av användarens mallar att fylla i formuläret med, eller skapar en ny från ett ärende */
export function UseTemplateDialog({ open, onClose, onApply }: UseTemplateDialogProps) {
  const [templates, setTemplates] = useState<EmploymentTemplate[] | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const confirm = useConfirm();

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch('/api/templates');
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error);
      const list = data.templates as EmploymentTemplate[];
      setTemplates(list);
      setSelectedId((current) =>
        list.some((t) => t.id === current) ? current : (list[0]?.id ?? null)
      );
    } catch (e) {
      setTemplates([]);
      setError((e as Error).message || 'Kunde inte hämta mallar');
    }
  }, []);

  useEffect(() => {
    if (open) {
      setTemplates(null);
      void load();
    }
  }, [open, load]);

  const handleDelete = async (template: EmploymentTemplate) => {
    const ok = await confirm({
      title: `Ta bort mallen "${template.name}"?`,
      message: 'Mallen tas bort och kan inte återställas.',
      confirmLabel: 'Ta bort',
      confirmColor: 'error',
      confirmIcon: <DeleteIcon />,
    });
    if (!ok) return;
    const res = await fetch(`/api/templates/${template.id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(data?.error ?? 'Mallen kunde inte tas bort');
      return;
    }
    await load();
  };

  const selected = templates?.find((t) => t.id === selectedId) ?? null;

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
        <DialogTitle>Använd mall</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Uppgifterna i mallen fylls i formuläret. Du kan granska och ändra dem i varje steg innan
            ärendet skickas.
          </Typography>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {templates === null && (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress size={28} />
            </Box>
          )}
          {templates?.length === 0 && (
            <Alert severity="info">
              Du har inga mallar ännu. Skapa en från din senaste anställning, eller öppna ett ärende
              och välj &quot;Spara som mall&quot;.
            </Alert>
          )}
          {templates && templates.length > 0 && (
            <List disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {templates.map((t) => (
                <ListItemButton
                  key={t.id}
                  selected={t.id === selectedId}
                  onClick={() => setSelectedId(t.id)}
                  onDoubleClick={() => onApply(t)}
                  sx={{
                    border: 1,
                    borderColor: t.id === selectedId ? 'primary.main' : 'divider',
                    borderRadius: 1,
                    alignItems: 'flex-start',
                    gap: 1,
                  }}
                >
                  <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600 }}>{t.name}</Typography>
                    {t.description && (
                      <Typography variant="body2" color="text.secondary">
                        {t.description}
                      </Typography>
                    )}
                    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 1 }}>
                      {groupLabels(t.groups).map((label) => (
                        <Chip key={label} label={label} size="small" variant="outlined" />
                      ))}
                    </Box>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: 'block', mt: 0.5 }}
                    >
                      Skapad {formatDate(t.createdAt)}
                      {t.sourceCaseId && ` från ärende #${t.sourceCaseId}`}
                    </Typography>
                  </Box>
                  <Tooltip title="Ta bort mall">
                    <IconButton
                      size="small"
                      aria-label={`Ta bort mallen ${t.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(t);
                      }}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </ListItemButton>
              ))}
            </List>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, justifyContent: 'space-between' }}>
          <Button startIcon={<AddIcon />} onClick={() => setSaveOpen(true)}>
            Ny mall från ärende
          </Button>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button onClick={onClose}>Avbryt</Button>
            <Button
              variant="contained"
              disabled={!selected}
              onClick={() => selected && onApply(selected)}
            >
              Använd mall
            </Button>
          </Box>
        </DialogActions>
      </Dialog>

      <SaveTemplateDialog
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        onSaved={(template) => {
          setSaveOpen(false);
          setSelectedId(template.id);
          void load();
        }}
      />
    </>
  );
}
