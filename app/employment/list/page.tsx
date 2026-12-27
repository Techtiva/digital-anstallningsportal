'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  Assignment as AssignmentIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import {
  Box,
  Container,
  Typography,
  Paper,
  Button,
  Alert,
  CircularProgress,
  Snackbar,
  Pagination,
} from '@mui/material';
import CaseActionsMenu from '@/components/cases/CaseActionsMenu';
import CasesFilter from '@/components/cases/CasesFilter';
import CasesTable from '@/components/cases/CasesTable';
import { ConfirmDialog } from '@/components/common';
import { fetchCases, deleteCase } from '@/lib/case-api';
import { filterCases, paginateCases } from '@/lib/case-filters';
import { mapApiCaseToFrontend } from '@/lib/case-helpers';
import { canCreateCasesRole } from '@/lib/rbac';
import type { EmploymentCase } from '@/types/cases';

const ITEMS_PER_PAGE = 20;

export default function MyCasesPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [cases, setCases] = useState<EmploymentCase[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedCase, setSelectedCase] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [caseToDelete, setCaseToDelete] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [page, setPage] = useState(1);

  const canCreateCase =
    canCreateCasesRole(session?.user?.role);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }

    const loadCases = async () => {
      setLoading(true);
      setError(null);

      const result = await fetchCases();
      if (result.success && result.data) {
        const mappedCases = result.data.cases.map(mapApiCaseToFrontend);
        setCases(mappedCases);
      } else if (result.error === 'Unauthorized') {
        router.push('/auth/signin');
      } else {
        setError(result.error ?? 'Ett fel uppstod vid hämtning av ärenden');
      }
      setLoading(false);
    };

    void loadCases();
  }, [session, status, router]);

  const filteredCases = filterCases(cases, searchQuery, statusFilter);
  const { paginatedItems: paginatedCases, totalPages } = paginateCases(
    filteredCases,
    page,
    ITEMS_PER_PAGE
  );

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter]);

  const handlePageChange = (_event: unknown, value: number) => {
    setPage(value);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStatusFilterChange = (
    _event: React.MouseEvent<HTMLElement>,
    newFilters: string[]
  ) => {
    setStatusFilter(newFilters);
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, caseId: string) => {
    setAnchorEl(event.currentTarget);
    setSelectedCase(caseId);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedCase(null);
  };

  const handleView = (caseId: string) => {
    router.push(`/employment/${caseId}`);
    handleMenuClose();
  };

  const handleEdit = (caseId: string) => {
    const caseItem = cases.find((c) => c.id === caseId);
    if (caseItem?.status === 'draft') {
      router.push(`/employment/new/step1?draft=${caseId}`);
    } else {
      router.push(`/employment/${caseId}/edit`);
    }
    handleMenuClose();
  };

  const handleDelete = (caseId: string) => {
    setCaseToDelete(caseId);
    setDeleteDialogOpen(true);
    handleMenuClose();
  };

  const confirmDelete = async () => {
    if (!caseToDelete) return;

    const result = await deleteCase(caseToDelete);
    if (result.success) {
      setCases(cases.filter((c) => c.id !== caseToDelete));
      setError(null);
      setDeleteDialogOpen(false);
      setCaseToDelete(null);
      setSnackbarMessage(result.data?.message ?? 'Ärendet har tagits bort');
      setSnackbarOpen(true);
    } else {
      setError(result.error ?? 'Ett fel uppstod vid borttagning');
      setDeleteDialogOpen(false);
      setCaseToDelete(null);
    }
  };

  const cancelDelete = () => {
    setDeleteDialogOpen(false);
    setCaseToDelete(null);
  };

  if (loading || status === 'loading') {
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

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 6 }}>
      <Container maxWidth="xl">
        <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
              <AssignmentIcon sx={{ fontSize: 40, color: 'primary.main' }} />
              <Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>
                Mina ärenden
              </Typography>
            </Box>
            <Typography variant="body1" color="text.secondary">
              Översikt över alla anställningsärenden
            </Typography>
          </Box>

          {canCreateCase && (
            <Button
              variant="contained"
              size="large"
              startIcon={<AddIcon />}
              onClick={() => router.push('/employment/new/step1')}
            >
              Ny anställning
            </Button>
          )}
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        <Paper elevation={2} sx={{ p: 3, mb: 3 }}>
          <CasesFilter
            searchQuery={searchQuery}
            statusFilter={statusFilter}
            onSearchChange={setSearchQuery}
            onStatusFilterChange={handleStatusFilterChange}
          />

          {cases.length === 0 ? (
            <Alert severity="info" sx={{ mt: 2 }}>
              Inga ärenden hittades.{' '}
              {canCreateCase && 'Skapa ditt första ärende genom att klicka på "Ny anställning".'}
            </Alert>
          ) : filteredCases.length === 0 ? (
            <Alert severity="info" sx={{ mt: 2 }}>
              Inga ärenden matchar dina filterkriterier.
            </Alert>
          ) : (
            <>
              <CasesTable
                cases={paginatedCases}
                onView={handleView}
                onEdit={handleEdit}
                onMenuOpen={handleMenuOpen}
              />

              {totalPages > 1 && (
                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
                  <Pagination
                    count={totalPages}
                    page={page}
                    onChange={handlePageChange}
                    color="primary"
                    size="large"
                    showFirstButton
                    showLastButton
                  />
                </Box>
              )}
            </>
          )}
        </Paper>

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            Visar {paginatedCases.length > 0 ? (page - 1) * ITEMS_PER_PAGE + 1 : 0}-
            {Math.min(page * ITEMS_PER_PAGE, filteredCases.length)} av {filteredCases.length}{' '}
            ärenden
            {cases.length !== filteredCases.length && ` (totalt ${cases.length} ärenden)`}
          </Typography>
        </Box>

        <CaseActionsMenu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
          onView={() => selectedCase && handleView(selectedCase)}
          onEdit={() => selectedCase && handleEdit(selectedCase)}
          onDelete={() => selectedCase && handleDelete(selectedCase)}
        />

        <ConfirmDialog
          open={deleteDialogOpen}
          title="Ta bort anställningsärende?"
          message={`Är du säker på att du vill ta bort ärendet ${caseToDelete}? Denna åtgärd kan inte ångras.`}
          confirmLabel="Ta bort"
          confirmColor="error"
          confirmIcon={<DeleteIcon />}
          onConfirm={confirmDelete}
          onCancel={cancelDelete}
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
