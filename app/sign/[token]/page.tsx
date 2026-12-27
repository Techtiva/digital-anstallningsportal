'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle as CheckCircleIcon, Draw as SignIcon } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Divider,
  Paper,
  Typography,
} from '@mui/material';
import BankIdSignDialog from '@/components/bankid/BankIdSignDialog';
import { formatDate } from '@/lib/format-date';

/**
 * Publik sida där arbetstagaren läser sitt anställningsavtal och signerar med BankID.
 * Ingen inloggning: länken är personlig och BankID godtar bara arbetstagarens personnummer.
 */

interface Contract {
  caseId: string;
  employeeName: string;
  jobTitle: string;
  department: string;
  employmentType: string;
  startDate: string;
  endDate: string;
  employmentLevel: number | null;
  workplace: string;
  collectiveAgreement: string;
  salaryType: string;
  monthlySalary: number | null;
  hourlySalary: number | null;
}

const formatMoney = (value: number | null) =>
  value ? new Intl.NumberFormat('sv-SE', { style: 'currency', currency: 'SEK' }).format(value) : '';

function Row({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 1 }}>
      <Typography color="text.secondary">{label}</Typography>
      <Typography sx={{ fontWeight: 500, textAlign: 'right' }}>{value}</Typography>
    </Box>
  );
}

export default function EmployeeSignPage() {
  const { token } = useParams<{ token: string }>();
  const [contract, setContract] = useState<Contract | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [signed, setSigned] = useState(false);

  useEffect(() => {
    fetch(`/api/public/sign/${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (res.ok) setContract(data as Contract);
        else setError(data.error ?? 'Länken kunde inte öppnas');
      })
      .catch(() => setError('Länken kunde inte öppnas'));
  }, [token]);

  const handleComplete = useCallback(() => {
    setDialogOpen(false);
    setSigned(true);
  }, []);

  const base = `/api/public/sign/${encodeURIComponent(token)}/bankid`;

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 6 }}>
      <Container maxWidth="sm">
        <Typography variant="h4" component="h1" sx={{ fontWeight: 600, mb: 3 }}>
          Signera anställningsavtal
        </Typography>

        {error && <Alert severity="error">{error}</Alert>}

        {!error && !contract && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        )}

        {signed && (
          <Alert severity="success" icon={<CheckCircleIcon />}>
            Tack! Du har signerat ditt anställningsavtal. Du kan stänga den här sidan.
          </Alert>
        )}

        {contract && !signed && (
          <Paper elevation={2} sx={{ p: 4 }}>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {contract.employeeName}
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              Anställningsärende #{contract.caseId}
            </Typography>
            <Divider sx={{ mb: 1 }} />
            <Row label="Befattning" value={contract.jobTitle} />
            <Row label="Avdelning" value={contract.department} />
            <Row label="Anställningsform" value={contract.employmentType} />
            <Row label="Startdatum" value={formatDate(contract.startDate)} />
            <Row label="Slutdatum" value={formatDate(contract.endDate)} />
            <Row
              label="Sysselsättningsgrad"
              value={contract.employmentLevel ? `${contract.employmentLevel} %` : ''}
            />
            <Row label="Arbetsplats" value={contract.workplace} />
            <Row label="Kollektivavtal" value={contract.collectiveAgreement} />
            <Row label="Löneform" value={contract.salaryType} />
            <Row label="Månadslön" value={formatMoney(contract.monthlySalary)} />
            <Row label="Timlön" value={formatMoney(contract.hourlySalary)} />
            <Divider sx={{ mt: 1, mb: 3 }} />
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Genom att signera med BankID godkänner du anställningsavtalet med ovanstående villkor.
              Endast BankID utfärdat på ditt personnummer kan användas.
            </Typography>
            <Button
              variant="contained"
              size="large"
              fullWidth
              startIcon={<SignIcon />}
              onClick={() => setDialogOpen(true)}
            >
              Signera med BankID
            </Button>
          </Paper>
        )}

        <BankIdSignDialog
          open={dialogOpen}
          title="Signera med BankID"
          startUrl={base}
          orderUrl={base}
          onComplete={handleComplete}
          onClose={() => setDialogOpen(false)}
        />
      </Container>
    </Box>
  );
}
