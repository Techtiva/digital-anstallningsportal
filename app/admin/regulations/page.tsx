'use client';

import { useState, useEffect } from 'react';
import { IconButton, Tooltip, Button, Dialog, DialogTitle, DialogContent, DialogActions, Divider, CircularProgress, Alert, Typography } from '@mui/material';
import { Settings as SettingsIcon, Gavel as GavelIcon } from '@mui/icons-material';
import ReferenceDataPage, { type RefDataItem } from '@/components/admin/ReferenceDataPage';
import CheckboxList, { type CheckboxListItem } from '@/components/admin/CheckboxList';

function LinksDialog({ item, onClose, onSaved }: { item: RefDataItem; onClose: () => void; onSaved: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allStandards, setAllStandards] = useState<CheckboxListItem[]>([]);
  const [standardIds, setStandardIds] = useState<number[]>([]);

  useEffect(() => {
    Promise.all([
      fetch(`/api/admin/regulations/${item.id}/links`).then((r) => r.json()),
      fetch('/api/reference/fulltime-standards').then((r) => r.json()),
    ]).then(([links, fts]) => {
      if (links.links) setStandardIds(links.links.fulltimeStandardIds ?? []);
      setAllStandards(fts.fulltimeStandards ?? []);
    });
  }, [item.id]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/regulations/${item.id}/links`, {
        method: 'PUT',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fulltimeStandardIds: standardIds }),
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
          Vilka heltidsmått ska visas för detta regelverk? Tom lista = alla visas.
        </Typography>
        <CheckboxList items={allStandards} selected={standardIds} onChange={setStandardIds} searchPlaceholder="Sök heltidsmått..." />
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

export default function AdminRegulationsPage() {
  const [linksFor, setLinksFor] = useState<RefDataItem | null>(null);

  return (
    <>
      <ReferenceDataPage
        title="Regelverk"
        description="Lägg till, redigera och inaktivera regelverk. Konfigurera kopplingar till heltidsmått."
        icon={<GavelIcon sx={{ fontSize: 36 }} />}
        apiBase="/api/admin/regulations"
        itemsKey="regulations"
        nameLabel="Regelverk"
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
