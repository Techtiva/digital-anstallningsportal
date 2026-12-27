// app/employment/[id]/page.tsx
'use client';

import { useState, useEffect, type SyntheticEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Delete as DeleteIcon } from '@mui/icons-material';
import {
  Box,
  Container,
  Paper,
  Button,
  Alert,
  Tabs,
  Tab,
  CircularProgress,
  Snackbar,
} from '@mui/material';
import CaseDetailedTab from '@/components/case-detail/CaseDetailedTab';
import CaseHeader from '@/components/case-detail/CaseHeader';
import CaseOverviewTab from '@/components/case-detail/CaseOverviewTab';
import CaseSigningPanel from '@/components/case-detail/CaseSigningPanel';
import { TabPanel, ConfirmDialog } from '@/components/common';
import { SaveTemplateDialog } from '@/components/templates/SaveTemplateDialog';
import { fetchCase, deleteCase } from '@/lib/case-api';
import { mapApiToUi } from '@/lib/case-detail-mapper';
import { canCreateCasesRole } from '@/lib/rbac';
import type { UiCase, TimelineEvent, Signature, CaseDetailResponse } from '@/types/case-detail';
import type { CaseStatus } from '@/types/cases';

/** ---- Re-export types for components ---- */
export type { UiCase, TimelineEvent, Signature };
export type UiStatus = CaseStatus;

export default function EmploymentCaseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const [currentTab, setCurrentTab] = useState(0);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [caseData, setCaseData] = useState<UiCase | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  // Ökas för att hämta om ärendet, t.ex. så att en ny historikrad syns
  const [reloadKey, setReloadKey] = useState(0);

  const caseId = params.id as string;

  useEffect(() => {
    const loadCase = async () => {
      // Omladdning efter t.ex. PDF-export sker i bakgrunden, utan att sidan byts mot en spinner
      if (reloadKey === 0) setLoading(true);
      setError(null);

      const result = await fetchCase(caseId);
      if (result.success && result.data) {
        const data = result.data as CaseDetailResponse;
        const ui = mapApiToUi(
          data.case,
          data.history,
          data.accountingRows,
          data.registerExtracts,
          data.salarySupplements,
          data.signatures
        );
        setCaseData(ui);
      } else {
        setError(result.error ?? 'Ett fel uppstod');
      }
      setLoading(false);
    };

    if (caseId) void loadCase();
  }, [caseId, reloadKey]);

  const handleTabChange = (_event: SyntheticEvent, newValue: number) =>
    setCurrentTab(newValue);

  const handleEdit = () => router.push(`/employment/${caseId}/edit`);
  const handleDelete = () => setDeleteDialogOpen(true);

  const confirmDelete = async () => {
    const result = await deleteCase(caseId);
    if (result.success) {
      setDeleteDialogOpen(false);
      setSnackbarMessage(result.data?.message ?? 'Ärendet har tagits bort');
      setSnackbarOpen(true);
      setTimeout(() => router.push('/employment/list'), 1500);
    } else {
      setError(result.error ?? 'Ett fel uppstod vid borttagning');
      setDeleteDialogOpen(false);
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const response = await fetch(`/api/cases/${caseId}/pdf`);
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.error ?? 'Kunde inte skapa PDF');
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `anstallningsarende-${caseId}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
      setReloadKey((key) => key + 1);
    } catch {
      setError('Kunde inte skapa PDF');
    } finally {
      setDownloading(false);
    }
  };

  const handleEditSection = (step: number) =>
    router.push(`/employment/${caseId}/edit?step=${step}`);

  if (loading) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          bgcolor: 'background.default',
          py: 6,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (!caseData) {
    return (
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 6 }}>
        <Container maxWidth="lg">
          <Alert severity="error" sx={{ mb: 3 }}>
            {error ?? 'Kunde inte hämta ärendet'}
          </Alert>
          <Button onClick={() => router.push('/employment/list')}>Tillbaka till listan</Button>
        </Container>
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 6 }}>
      <Container maxWidth="lg">
        {error && (
          <Alert severity="warning" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        <CaseHeader
          caseId={caseData.id}
          status={caseData.status}
          createdAt={caseData.createdAt}
          updatedAt={caseData.updatedAt}
          onBack={() => router.push('/employment/list')}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onDownload={() => void handleDownload()}
          downloading={downloading}
          onSaveTemplate={
            canCreateCasesRole(session?.user?.role) ? () => setSaveTemplateOpen(true) : undefined
          }
        />

        <SaveTemplateDialog
          open={saveTemplateOpen}
          caseId={caseData.id}
          suggestedName={[
            `${caseData.employee.firstName} ${caseData.employee.lastName}`.trim(),
            caseData.employmentDetails.jobTitle,
          ]
            .filter(Boolean)
            .join(' – ')}
          onClose={() => setSaveTemplateOpen(false)}
          onSaved={(template) => {
            setSaveTemplateOpen(false);
            setSnackbarMessage(`Mallen "${template.name}" har sparats`);
            setSnackbarOpen(true);
          }}
        />

        <CaseSigningPanel
          caseId={caseData.id}
          signable={caseData.status === 'pending'}
          signatures={caseData.signatures}
          onSigned={() => setReloadKey((key) => key + 1)}
        />

        <Paper elevation={2} sx={{ mb: 3 }}>
          <Tabs
            value={currentTab}
            onChange={handleTabChange}
            variant="fullWidth"
            sx={{ borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab label="Översikt" />
            <Tab label="Detaljer" />
          </Tabs>

          <TabPanel value={currentTab} index={0} id="case">
            <CaseOverviewTab
              caseData={caseData}
              employee={caseData.employee}
              employmentDetails={caseData.employmentDetails}
              recruiter={caseData.recruiter}
              salaryInfo={caseData.salaryInfo}
              registerExtracts={caseData.registerExtracts}
              salarySupplements={caseData.salarySupplements}
              timeline={caseData.timeline}
              onEditSection={handleEditSection}
            />
          </TabPanel>

          <TabPanel value={currentTab} index={1} id="case">
            <CaseDetailedTab
              caseData={caseData}
              employee={caseData.employee}
              employmentDetails={caseData.employmentDetails}
              recruiter={caseData.recruiter}
              salaryInfo={caseData.salaryInfo}
              registerExtracts={caseData.registerExtracts}
              salarySupplements={caseData.salarySupplements}
              timeline={caseData.timeline}
            />
          </TabPanel>
        </Paper>

        <ConfirmDialog
          open={deleteDialogOpen}
          title="Ta bort anställningsärende?"
          message={`Är du säker på att du vill ta bort ärendet ${caseData.id}? Denna åtgärd kan inte ångras.`}
          confirmLabel="Ta bort"
          confirmColor="error"
          confirmIcon={<DeleteIcon />}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteDialogOpen(false)}
        />

        <Snackbar
          open={snackbarOpen}
          autoHideDuration={6000}
          onClose={() => setSnackbarOpen(false)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert onClose={() => setSnackbarOpen(false)} severity="success" sx={{ width: '100%' }}>
            {snackbarMessage}
          </Alert>
        </Snackbar>
      </Container>
    </Box>
  );
}
