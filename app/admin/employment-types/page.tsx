'use client';

import { useEffect, useState } from 'react';
import { IconButton, Tooltip, Button, Dialog, DialogTitle, DialogContent, DialogActions, Divider, CircularProgress, Alert, Typography } from '@mui/material';
import { Settings as SettingsIcon, Assignment as AssignmentIcon } from '@mui/icons-material';
import ReferenceDataPage, { type RefDataItem } from '@/components/admin/ReferenceDataPage';
import CheckboxList, { type CheckboxListItem } from '@/components/admin/CheckboxList';

// ─── Links Dialog ─────────────────────────────────────────────────────────────

function LinksDialog({
  item,
  onClose,
  onSaved,
}: {
  item: RefDataItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allSalaryTypes, setAllSalaryTypes] = useState<CheckboxListItem[]>([]);
  const [allLeaveOptions, setAllLeaveOptions] = useState<CheckboxListItem[]>([]);
  const [allCollectiveAgreements, setAllCollectiveAgreements] = useState<CheckboxListItem[]>([]);
  const [salaryTypeIds, setSalaryTypeIds] = useState<number[]>([]);
  const [leaveOptionIds, setLeaveOptionIds] = useState<number[]>([]);
  const [collectiveAgreementIds, setCollectiveAgreementIds] = useState<number[]>([]);
  const [tab, setTab] = useState(0);

  useEffect(() => {
    Promise.all([
      fetch(`/api/admin/employment-types/${item.id}/links`).then((r) => r.json()),
      fetch('/api/reference/salary-types').then((r) => r.json()),
      fetch('/api/reference/leave-salary-options').then((r) => r.json()),
      fetch('/api/reference/collective-agreements').then((r) => r.json()),
    ]).then(([links, st, lso, ca]) => {
      if (links.links) {
        setSalaryTypeIds(links.links.salaryTypeIds ?? []);
        setLeaveOptionIds(links.links.leaveSalaryOptionIds ?? []);
        setCollectiveAgreementIds(links.links.collectiveAgreementIds ?? []);
      }
      setAllSalaryTypes(st.salaryTypes ?? []);
      setAllLeaveOptions(lso.leaveSalaryOptions ?? []);
      setAllCollectiveAgreements(ca.collectiveAgreements ?? []);
    });
  }, [item.id]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/employment-types/${item.id}/links`, {
        method: 'PUT',
        // eslint-disable-next-line @typescript-eslint/naming-convention
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ salaryTypeIds, leaveSalaryOptionIds: leaveOptionIds, collectiveAgreementIds }),
      });
      if (!res.ok) throw new Error('Kunde inte spara kopplingar');
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fel');
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { label: `Löneformer${salaryTypeIds.length ? ` (${salaryTypeIds.length})` : ''}`, items: allSalaryTypes, ids: salaryTypeIds, setIds: setSalaryTypeIds, placeholder: 'Sök löneform...' },
    { label: `Semester/ferie${leaveOptionIds.length ? ` (${leaveOptionIds.length})` : ''}`, items: allLeaveOptions, ids: leaveOptionIds, setIds: setLeaveOptionIds, placeholder: 'Sök alternativ...' },
    { label: `Kollektivavtal${collectiveAgreementIds.length ? ` (${collectiveAgreementIds.length})` : ''}`, items: allCollectiveAgreements, ids: collectiveAgreementIds, setIds: setCollectiveAgreementIds, placeholder: 'Sök kollektivavtal...' },
  ];

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Kopplingar: {item.name}</DialogTitle>
      <DialogContent sx={{ pt: 2 }}>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          {tabs.map((t, i) => (
            <Button key={i} variant={tab === i ? 'contained' : 'outlined'} size="small" onClick={() => setTab(i)}>
              {t.label}
            </Button>
          ))}
        </div>
        {tabs.map((t, i) => (
          <div key={i} style={{ display: tab === i ? 'block' : 'none' }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Tom lista = alla alternativ visas.
            </Typography>
            <CheckboxList items={t.items} selected={t.ids} onChange={t.setIds} searchPlaceholder={t.placeholder} />
          </div>
        ))}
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

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminEmploymentTypesPage() {
  const [linksFor, setLinksFor] = useState<RefDataItem | null>(null);

  return (
    <>
      <ReferenceDataPage
        title="Anställningsformer"
        description="Lägg till, redigera och inaktivera anställningsformer. Konfigurera kopplingar till löneformer, semester/ferie och kollektivavtal."
        icon={<AssignmentIcon sx={{ fontSize: 36 }} />}
        apiBase="/api/admin/employment-types"
        itemsKey="employmentTypes"
        nameLabel="Anställningsform"
        extraActions={(item) => (
          <Tooltip title="Konfigurera kopplingar">
            <IconButton size="small" color="primary" onClick={() => setLinksFor(item)}>
              <SettingsIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      />
      {linksFor && (
        <LinksDialog
          item={linksFor}
          onClose={() => setLinksFor(null)}
          onSaved={() => setLinksFor(null)}
        />
      )}
    </>
  );
}
