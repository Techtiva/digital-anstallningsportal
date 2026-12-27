'use client';

import { useState, useEffect } from 'react';
import { IconButton, Tooltip, Button, Dialog, DialogTitle, DialogContent, DialogActions, Divider, CircularProgress, Alert, Typography } from '@mui/material';
import { Settings as SettingsIcon, Euro as EuroIcon } from '@mui/icons-material';
import ReferenceDataPage, { type RefDataItem } from '@/components/admin/ReferenceDataPage';
import CheckboxList, { type CheckboxListItem } from '@/components/admin/CheckboxList';

function LinksDialog({ item, onClose, onSaved }: { item: RefDataItem; onClose: () => void; onSaved: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allRegulations, setAllRegulations] = useState<CheckboxListItem[]>([]);
  const [regulationIds, setRegulationIds] = useState<number[]>([]);

  useEffect(() => {
    Promise.all([
      fetch(`/api/admin/salary-types/${item.id}/links`).then((r) => r.json()),
      fetch('/api/reference/regulations').then((r) => r.json()),
    ]).then(([links, reg]) => {
      if (links.links) setRegulationIds(links.links.regulationIds ?? []);
      setAllRegulations(reg.regulations ?? []);
    });
  }, [item.id]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/salary-types/${item.id}/links`, {
        method: 'PUT',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ regulationIds }),
      });
      if (!res.ok) throw new Error('Kunde inte spara');
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fel');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Kopplingar: {item.name}</DialogTitle>
      <DialogContent sx={{ pt: 3 }}>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Vilka regelverk ska visas när denna löneform väljs? Tom lista = alla visas.
        </Typography>
        <CheckboxList items={allRegulations} selected={regulationIds} onChange={setRegulationIds} searchPlaceholder="Sök regelverk..." />
      </DialogContent>
      <Divider />
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={saving}>Avbryt</Button>
        <Button variant="contained" onClick={handleSave} disabled={saving}
          startIcon={saving ? <CircularProgress size={16} /> : undefined}>
          {saving ? 'Sparar...' : 'Spara'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function AdminSalaryTypesPage() {
  const [linksFor, setLinksFor] = useState<RefDataItem | null>(null);

  return (
    <>
      <ReferenceDataPage
        title="Löneformer"
        description="Lägg till, redigera och inaktivera löneformer. Konfigurera kopplingar till regelverk."
        icon={<EuroIcon sx={{ fontSize: 36 }} />}
        apiBase="/api/admin/salary-types"
        itemsKey="salaryTypes"
        nameLabel="Löneform"
        extraActions={(item) => (
          <Tooltip title="Konfigurera kopplingar">
            <IconButton size="small" color="primary" onClick={() => setLinksFor(item)}>
              <SettingsIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      />
      {linksFor && (
        <LinksDialog item={linksFor} onClose={() => setLinksFor(null)} onSaved={() => setLinksFor(null)} />
      )}
    </>
  );
}
