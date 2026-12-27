'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Button, Table, TableHead, TableRow, TableCell, TableBody,
  TableContainer, Paper, Chip, IconButton, Tooltip, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, Switch, FormControlLabel,
  CircularProgress, Alert, Divider, InputAdornment,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  PowerSettingsNew as ToggleIcon,
  Search as SearchIcon,
} from '@mui/icons-material';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface RefDataItem {
  id: number;
  name: string;
  code?: string | null;
  description?: string | null;
  active: boolean;
  [key: string]: unknown;
}

export interface ExtraField {
  key: string;
  label: string;
  type?: 'text' | 'number';
  required?: boolean;
}

interface ReferenceDataPageProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  apiBase: string;
  itemsKey: string;
  nameLabel?: string;
  hasCode?: boolean;
  hasDescription?: boolean;
  extraFields?: ExtraField[];
  /** Optional extra action buttons rendered per row (e.g. "Configure links") */
  extraActions?: (item: RefDataItem, reload: () => void) => React.ReactNode;
}

// ─── Add/Edit Dialog ──────────────────────────────────────────────────────────

function ItemDialog({
  item,
  nameLabel,
  hasCode,
  hasDescription,
  extraFields,
  apiBase,
  onClose,
  onSaved,
}: {
  item: RefDataItem | null;
  nameLabel: string;
  hasCode: boolean;
  hasDescription: boolean;
  extraFields: ExtraField[];
  apiBase: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = item === null;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(item?.name ?? '');
  const [code, setCode] = useState(item?.code ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [active, setActive] = useState(item?.active ?? true);
  const [extras, setExtras] = useState<Record<string, string>>(
    Object.fromEntries(extraFields.map((f) => [f.key, String(item?.[f.key] ?? '')]))
  );

  const handleSave = async () => {
    if (!name.trim()) { setError(`${nameLabel} är obligatoriskt`); return; }
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        ...(hasCode ? { code: code.trim() || null } : {}),
        ...(hasDescription ? { description: description.trim() || null } : {}),
        active,
        ...Object.fromEntries(extraFields.map((f) => [f.key, extras[f.key] || null])),
      };
      const url = isNew ? apiBase : `${apiBase}/${item!.id}`;
      const method = isNew ? 'POST' : 'PUT';
      const res = await fetch(url, {
        method,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Kunde inte spara');
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ett fel uppstod');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{isNew ? `Ny ${nameLabel.toLowerCase()}` : `Redigera: ${item!.name}`}</DialogTitle>
      <DialogContent sx={{ pt: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField
          label={`${nameLabel} *`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          fullWidth
          autoFocus
          error={!name.trim()}
        />
        {hasCode && (
          <TextField
            label="Kod"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            fullWidth
          />
        )}
        {hasDescription && (
          <TextField
            label="Beskrivning"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            fullWidth
            multiline
            rows={2}
          />
        )}
        {extraFields.map((f) => (
          <TextField
            key={f.key}
            label={f.label + (f.required ? ' *' : '')}
            type={f.type ?? 'text'}
            value={extras[f.key]}
            onChange={(e) => setExtras((prev) => ({ ...prev, [f.key]: e.target.value }))}
            fullWidth
          />
        ))}
        <FormControlLabel
          control={<Switch checked={active} onChange={(e) => setActive(e.target.checked)} />}
          label="Aktiv (visas i rullmenyer)"
        />
      </DialogContent>
      <Divider />
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={saving}>Avbryt</Button>
        <Button
          variant="contained"
          onClick={handleSave}
          disabled={saving || !name.trim()}
          startIcon={saving ? <CircularProgress size={16} /> : undefined}
        >
          {saving ? 'Sparar...' : 'Spara'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function ReferenceDataPage({
  title,
  description,
  icon,
  apiBase,
  itemsKey,
  nameLabel = 'Namn',
  hasCode = true,
  hasDescription = true,
  extraFields = [],
  extraActions,
}: ReferenceDataPageProps) {
  const [items, setItems] = useState<RefDataItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<RefDataItem | null | undefined>(undefined); // undefined=closed, null=new
  const [search, setSearch] = useState('');
  const [toggling, setToggling] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(apiBase);
      const data = await res.json();
      setItems(data[itemsKey] ?? []);
    } catch {
      setError('Kunde inte hämta data');
    } finally {
      setLoading(false);
    }
  }, [apiBase, itemsKey]);

  useEffect(() => { void load(); }, [load]);

  const toggleActive = async (item: RefDataItem) => {
    setToggling(item.id);
    try {
      await fetch(`${apiBase}/${item.id}`, {
        method: 'PUT',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...item, active: !item.active }),
      });
      void load();
    } finally {
      setToggling(null);
    }
  };

  const filtered = items.filter((item) =>
    item.name.toLowerCase().includes(search.toLowerCase()) ||
    (item.code ?? '').toLowerCase().includes(search.toLowerCase())
  );

  const active = filtered.filter((i) => i.active);
  const inactive = filtered.filter((i) => !i.active);
  const sorted = [...active, ...inactive];

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
        <Box sx={{ color: 'primary.main', display: 'flex', alignItems: 'center', fontSize: 36 }}>{icon}</Box>
        <Box>
          <Typography variant="h5" fontWeight={700}>{title}</Typography>
          <Typography variant="body2" color="text.secondary">{description}</Typography>
        </Box>
      </Box>
      <Divider sx={{ mb: 3 }} />

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Box sx={{ display: 'flex', gap: 2, mb: 2, alignItems: 'center' }}>
        <TextField
          size="small"
          placeholder="Sök..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ width: 260 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>
            ),
          }}
        />
        <Box sx={{ flex: 1 }} />
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing(null)}>
          Ny {nameLabel.toLowerCase()}
        </Button>
      </Box>

      <Paper elevation={1}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: 'action.hover' }}>
                <TableCell><strong>{nameLabel}</strong></TableCell>
                {hasCode && <TableCell><strong>Kod</strong></TableCell>}
                {hasDescription && <TableCell><strong>Beskrivning</strong></TableCell>}
                {extraFields.map((f) => (
                  <TableCell key={f.key}><strong>{f.label}</strong></TableCell>
                ))}
                <TableCell align="center"><strong>Status</strong></TableCell>
                <TableCell align="right"><strong>Åtgärder</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={10} align="center" sx={{ py: 4 }}>
                    <CircularProgress size={24} />
                  </TableCell>
                </TableRow>
              ) : sorted.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} align="center" sx={{ py: 4 }}>
                    <Typography variant="body2" color="text.secondary">Inga poster hittades</Typography>
                  </TableCell>
                </TableRow>
              ) : sorted.map((item) => (
                <TableRow
                  key={item.id}
                  hover
                  sx={{ opacity: item.active ? 1 : 0.5 }}
                >
                  <TableCell>
                    <Typography variant="body2" fontWeight={500}>{item.name}</Typography>
                  </TableCell>
                  {hasCode && (
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">{item.code ?? '—'}</Typography>
                    </TableCell>
                  )}
                  {hasDescription && (
                    <TableCell sx={{ maxWidth: 240 }}>
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {item.description ?? '—'}
                      </Typography>
                    </TableCell>
                  )}
                  {extraFields.map((f) => (
                    <TableCell key={f.key}>
                      <Typography variant="body2" color="text.secondary">
                        {String(item[f.key] ?? '—')}
                      </Typography>
                    </TableCell>
                  ))}
                  <TableCell align="center">
                    <Chip
                      label={item.active ? 'Aktiv' : 'Inaktiv'}
                      size="small"
                      color={item.active ? 'success' : 'default'}
                    />
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    {extraActions?.(item, load)}
                    <Tooltip title="Redigera">
                      <IconButton size="small" onClick={() => setEditing(item)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={item.active ? 'Inaktivera' : 'Aktivera'}>
                      <IconButton
                        size="small"
                        color={item.active ? 'warning' : 'success'}
                        onClick={() => toggleActive(item)}
                        disabled={toggling === item.id}
                      >
                        {toggling === item.id
                          ? <CircularProgress size={16} />
                          : <ToggleIcon fontSize="small" />}
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {editing !== undefined && (
        <ItemDialog
          item={editing}
          nameLabel={nameLabel}
          hasCode={hasCode}
          hasDescription={hasDescription}
          extraFields={extraFields}
          apiBase={apiBase}
          onClose={() => setEditing(undefined)}
          onSaved={() => { setEditing(undefined); void load(); }}
        />
      )}
    </Box>
  );
}
