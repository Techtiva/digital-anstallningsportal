'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  Button,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  Paper,
  Chip,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tabs,
  Tab,
  TextField,
  Switch,
  FormControlLabel,
  CircularProgress,
  Alert,
  Divider,
  InputAdornment,
} from '@mui/material';
import CheckboxList, { type CheckboxListItem } from '@/components/admin/CheckboxList';
import { useConfirm } from '@/components/common';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
  Work as WorkIcon,
} from '@mui/icons-material';

// ─── Types ────────────────────────────────────────────────────────────────────

interface AdminPosition {
  id: number;
  name: string;
  positionCode: string | null;
  aidCode: string | null;
  description: string | null;
  qualifications: string | null;
  active: boolean;
  responsibilityCodeCount: number;
  employmentTypeCount: number;
  regulationCount: number;
}

interface PositionLinks {
  responsibilityCodeIds: number[];
  employmentTypeIds: number[];
  regulationIds: number[];
}

type RefItem = CheckboxListItem;

// ─── PositionDialog ───────────────────────────────────────────────────────────

interface PositionDialogProps {
  position: AdminPosition | null; // null = new
  allRespCodes: RefItem[];
  allEmpTypes: RefItem[];
  allRegulations: RefItem[];
  onClose: () => void;
  onSaved: () => void;
}

function PositionDialog({
  position,
  allRespCodes,
  allEmpTypes,
  allRegulations,
  onClose,
  onSaved,
}: PositionDialogProps) {
  const isNew = position === null;
  const [tab, setTab] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Basic info state
  const [name, setName] = useState(position?.name ?? '');
  const [positionCode, setPositionCode] = useState(position?.positionCode ?? '');
  const [aidCode, setAidCode] = useState(position?.aidCode ?? '');
  const [description, setDescription] = useState(position?.description ?? '');
  const [qualifications, setQualifications] = useState(position?.qualifications ?? '');
  const [active, setActive] = useState(position?.active ?? true);

  // Link state
  const [selectedRespCodes, setSelectedRespCodes] = useState<number[]>([]);
  const [selectedEmpTypes, setSelectedEmpTypes] = useState<number[]>([]);
  const [selectedRegs, setSelectedRegs] = useState<number[]>([]);
  const [linksLoaded, setLinksLoaded] = useState(false);

  useEffect(() => {
    if (isNew) { setLinksLoaded(true); return; }
    fetch(`/api/admin/positions/${position!.id}/links`)
      .then((r) => r.json())
      .then((data) => {
        if (data.links) {
          setSelectedRespCodes(data.links.responsibilityCodeIds ?? []);
          setSelectedEmpTypes(data.links.employmentTypeIds ?? []);
          setSelectedRegs(data.links.regulationIds ?? []);
        }
        setLinksLoaded(true);
      })
      .catch(() => setLinksLoaded(true));
  }, [isNew, position]);

  const handleSave = async () => {
    if (!name.trim()) { setError('Titelnamn är obligatoriskt'); return; }
    setSaving(true);
    setError(null);

    try {
      // 1. Save basic info
      const basicPayload = { name: name.trim(), positionCode, aidCode, description, qualifications, active };

      let posId = position?.id;
      if (isNew) {
        const res = await fetch('/api/admin/positions', {
          method: 'POST',
          // eslint-disable-next-line @typescript-eslint/naming-convention
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(basicPayload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? 'Kunde inte skapa titel');
        posId = data.id;
      } else {
        const res = await fetch(`/api/admin/positions/${position!.id}`, {
          method: 'PUT',
          // eslint-disable-next-line @typescript-eslint/naming-convention
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(basicPayload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? 'Kunde inte spara titel');
      }

      // 2. Save links
      const linksRes = await fetch(`/api/admin/positions/${posId}/links`, {
        method: 'PUT',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          responsibilityCodeIds: selectedRespCodes,
          employmentTypeIds: selectedEmpTypes,
          regulationIds: selectedRegs,
        }),
      });
      if (!linksRes.ok) throw new Error('Kunde inte spara kopplingar');

      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ett fel uppstod');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>
        {isNew ? 'Ny titel' : `Redigera: ${position!.name}`}
      </DialogTitle>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ px: 3, borderBottom: 1, borderColor: 'divider' }}>
        <Tab label="Grundinfo" />
        <Tab label={`Ansvarskoder${selectedRespCodes.length ? ` (${selectedRespCodes.length})` : ''}`} />
        <Tab label={`Anställningsformer${selectedEmpTypes.length ? ` (${selectedEmpTypes.length})` : ''}`} />
        <Tab label={`Regelverk${selectedRegs.length ? ` (${selectedRegs.length})` : ''}`} />
      </Tabs>

      <DialogContent sx={{ pt: 3, minHeight: 380 }}>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {tab === 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label="Titelnamn *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              fullWidth
              autoFocus
              error={!name.trim()}
              helperText={!name.trim() ? 'Obligatoriskt' : ''}
            />
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField
                label="Befattningskod"
                value={positionCode}
                onChange={(e) => setPositionCode(e.target.value)}
                fullWidth
              />
              <TextField
                label="AID-kod"
                value={aidCode}
                onChange={(e) => setAidCode(e.target.value)}
                fullWidth
              />
            </Box>
            <TextField
              label="Beskrivning"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              fullWidth
              multiline
              rows={2}
            />
            <TextField
              label="Kvalifikationer"
              value={qualifications}
              onChange={(e) => setQualifications(e.target.value)}
              fullWidth
              multiline
              rows={2}
            />
            <FormControlLabel
              control={<Switch checked={active} onChange={(e) => setActive(e.target.checked)} />}
              label="Aktiv (visas i rullmenyer)"
            />
          </Box>
        )}

        {!linksLoaded ? (
          tab !== 0 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', pt: 4 }}>
              <CircularProgress size={24} />
            </Box>
          )
        ) : (
          <>
            {tab === 1 && (
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Välj vilka ansvarskoder/enheter som ska kunna använda denna titel. Tom lista = alla enheter kan välja titeln.
                </Typography>
                <CheckboxList
                  items={allRespCodes}
                  selected={selectedRespCodes}
                  onChange={setSelectedRespCodes}
                  labelKey="displayName"
                  searchPlaceholder="Sök ansvarskod..."
                />
              </Box>
            )}

            {tab === 2 && (
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Välj vilka anställningsformer som är tillåtna för denna titel. Tom lista = alla anställningsformer är tillåtna.
                </Typography>
                <CheckboxList
                  items={allEmpTypes}
                  selected={selectedEmpTypes}
                  onChange={setSelectedEmpTypes}
                  labelKey="name"
                  searchPlaceholder="Sök anställningsform..."
                />
              </Box>
            )}

            {tab === 3 && (
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Välj vilka regelverk som gäller för denna titel. Tom lista = alla regelverk är tillåtna.
                </Typography>
                <CheckboxList
                  items={allRegulations}
                  selected={selectedRegs}
                  onChange={setSelectedRegs}
                  labelKey="name"
                  searchPlaceholder="Sök regelverk..."
                />
              </Box>
            )}
          </>
        )}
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

// ─── Main page ────────────────────────────────────────────────────────────────

export default function AdminTitlesPage() {
  const [positions, setPositions] = useState<AdminPosition[]>([]);
  const [allRespCodes, setAllRespCodes] = useState<RefItem[]>([]);
  const [allEmpTypes, setAllEmpTypes] = useState<RefItem[]>([]);
  const [allRegulations, setAllRegulations] = useState<RefItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogPosition, setDialogPosition] = useState<AdminPosition | null | undefined>(undefined); // undefined = closed
  const [search, setSearch] = useState('');
  const confirm = useConfirm();

  const loadPositions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/positions');
      const data = await res.json();
      setPositions(data.positions ?? []);
    } catch {
      setError('Kunde inte hämta titlar');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPositions();

    // Load reference data in parallel
    Promise.all([
      fetch('/api/admin/responsibility-codes').then((r) => r.json()),
      fetch('/api/reference/employment-types').then((r) => r.json()),
      fetch('/api/reference/regulations').then((r) => r.json()),
    ]).then(([rc, et, reg]) => {
      setAllRespCodes(rc.responsibilityCodes ?? []);
      setAllEmpTypes(et.employmentTypes ?? []);
      setAllRegulations(reg.regulations ?? []);
    });
  }, [loadPositions]);

  const handleDelete = async (position: AdminPosition) => {
    const ok = await confirm({
      title: `Ta bort "${position.name}"?`,
      message: 'Titlar som används i ärenden avaktiveras i stället för att tas bort.',
      confirmLabel: 'Ta bort',
      confirmColor: 'error',
      confirmIcon: <DeleteIcon />,
    });
    if (!ok) return;
    await fetch(`/api/admin/positions/${position.id}`, { method: 'DELETE' });
    void loadPositions();
  };

  const filtered = positions.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.positionCode ?? '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
        <WorkIcon sx={{ fontSize: 36, color: 'primary.main' }} />
        <Box>
          <Typography variant="h5" fontWeight={700}>Administrera titlar</Typography>
          <Typography variant="body2" color="text.secondary">
            Hantera anställningstitlar och koppla dem till enheter, anställningsformer och regelverk
          </Typography>
        </Box>
      </Box>

      <Divider sx={{ mb: 3 }} />

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {/* Toolbar */}
      <Box sx={{ display: 'flex', gap: 2, mb: 2, alignItems: 'center' }}>
        <TextField
          size="small"
          placeholder="Sök titel eller kod..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ width: 280 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
        <Box sx={{ flex: 1 }} />
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setDialogPosition(null)}
        >
          Ny titel
        </Button>
      </Box>

      {/* Table */}
      <Paper elevation={1}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: 'action.hover' }}>
                <TableCell><strong>Titel</strong></TableCell>
                <TableCell><strong>Kod</strong></TableCell>
                <TableCell align="center"><strong>Ansvarskoder</strong></TableCell>
                <TableCell align="center"><strong>Anst.former</strong></TableCell>
                <TableCell align="center"><strong>Regelverk</strong></TableCell>
                <TableCell align="center"><strong>Status</strong></TableCell>
                <TableCell align="right"><strong>Åtgärder</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                    <CircularProgress size={24} />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                    <Typography variant="body2" color="text.secondary">
                      {search ? 'Inga titlar matchar sökningen' : 'Inga titlar hittades'}
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((pos) => (
                  <TableRow key={pos.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={500}>{pos.name}</Typography>
                      {pos.description && (
                        <Typography variant="caption" color="text.secondary">{pos.description}</Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">
                        {pos.positionCode ?? '—'}
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Chip
                        label={pos.responsibilityCodeCount || 'Alla'}
                        size="small"
                        color={pos.responsibilityCodeCount > 0 ? 'primary' : 'default'}
                        variant={pos.responsibilityCodeCount > 0 ? 'filled' : 'outlined'}
                      />
                    </TableCell>
                    <TableCell align="center">
                      <Chip
                        label={pos.employmentTypeCount || 'Alla'}
                        size="small"
                        color={pos.employmentTypeCount > 0 ? 'primary' : 'default'}
                        variant={pos.employmentTypeCount > 0 ? 'filled' : 'outlined'}
                      />
                    </TableCell>
                    <TableCell align="center">
                      <Chip
                        label={pos.regulationCount || 'Alla'}
                        size="small"
                        color={pos.regulationCount > 0 ? 'primary' : 'default'}
                        variant={pos.regulationCount > 0 ? 'filled' : 'outlined'}
                      />
                    </TableCell>
                    <TableCell align="center">
                      <Chip
                        label={pos.active ? 'Aktiv' : 'Inaktiv'}
                        size="small"
                        color={pos.active ? 'success' : 'default'}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Redigera">
                        <IconButton size="small" onClick={() => setDialogPosition(pos)}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Ta bort">
                        <IconButton size="small" color="error" onClick={() => handleDelete(pos)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Legend */}
      <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
        Chip med siffra = begränsat antal kopplingar. "Alla" = inga begränsningar satta (alla visas i formuläret).
      </Typography>

      {/* Edit/Create dialog */}
      {dialogPosition !== undefined && (
        <PositionDialog
          position={dialogPosition}
          allRespCodes={allRespCodes}
          allEmpTypes={allEmpTypes}
          allRegulations={allRegulations}
          onClose={() => setDialogPosition(undefined)}
          onSaved={() => {
            setDialogPosition(undefined);
            void loadPositions();
          }}
        />
      )}
    </Box>
  );
}
