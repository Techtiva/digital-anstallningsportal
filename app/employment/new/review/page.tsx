'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  NavigateBefore,
  Check as CheckIcon,
  Info as InfoIcon,
} from '@mui/icons-material';
import {
  Box,
  Container,
  Button,
  Paper,
  Typography,
  Alert,
  Snackbar,
  CircularProgress,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import {
  RecruiterReviewSection,
  EmployeeReviewSection,
  EmploymentDetailsReviewSection,
  SalaryReviewSection,
} from '@/components/review';
import { useEmploymentForm } from '@/contexts/EmploymentFormContext';
import { submitEmployment } from '@/lib/employment-submit';
import { canAccessStep } from '@/lib/form-validation';

export default function ReviewPage() {
  const router = useRouter();
  const { formData, clearFormData } = useEmploymentForm();
  const [showSubmitNotification, setShowSubmitNotification] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [caseNumber, setCaseNumber] = useState<string>('');

  useEffect(() => {
    const access = canAccessStep(5, formData);
    if (!access.canAccess && access.redirectTo) {
      router.replace(`/employment/new/${access.redirectTo}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setError(null);

    const result = await submitEmployment(formData);

    if (result.success) {
      setCaseNumber(result.caseNumber ?? '');
      setShowSubmitNotification(true);
      clearFormData();

      setTimeout(() => {
        router.push('/');
      }, 3000);
    } else {
      setError(result.error ?? 'Ett fel uppstod vid inskickning');
    }

    setIsSubmitting(false);
  };

  const handleBack = () => {
    router.push('/employment/new/step4');
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 4 }}>
      <Container maxWidth="lg">
        <Box sx={{ mb: 4 }}>
          <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 600 }}>
            Granska anställningsunderlag
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Steg 5 av 5 - Kontrollera att all information är korrekt innan du skickar in
          </Typography>
        </Box>

        <Grid container spacing={3}>
          <Grid size={12}>
            <RecruiterReviewSection responsibilityCode={formData.recruiter?.responsibilityCode} />
          </Grid>

          <Grid size={12}>
            <EmployeeReviewSection employee={formData.employee} />
          </Grid>

          <Grid size={12}>
            <EmploymentDetailsReviewSection employmentDetails={formData.employmentDetails} />
          </Grid>

          <Grid size={12}>
            <SalaryReviewSection salaryInfo={formData.salaryInfo} />
          </Grid>
        </Grid>

        {error && (
          <Alert severity="error" sx={{ mt: 3 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {!error && (
          <Alert severity="info" icon={<InfoIcon />} sx={{ mt: 3 }}>
            När du klickar på &quot;Skicka in&quot; kommer anställningsunderlaget att sparas i
            systemet och ärendet kommer att skapas.
          </Alert>
        )}

        <Paper elevation={2} sx={{ p: 3, mt: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Button
              onClick={handleBack}
              startIcon={<NavigateBefore />}
              size="large"
              disabled={isSubmitting}
              sx={{ textTransform: 'none' }}
            >
              Föregående
            </Button>

            <Typography variant="body2" color="text.secondary">
              Steg 5 av 5
            </Typography>

            <Button
              onClick={handleSubmit}
              variant="contained"
              color="success"
              size="large"
              endIcon={isSubmitting ? <CircularProgress size={20} color="inherit" /> : <CheckIcon />}
              sx={{ minWidth: 200, textTransform: 'none' }}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Skickar in...' : 'Skicka in underlag'}
            </Button>
          </Box>
        </Paper>

        <Snackbar
          open={showSubmitNotification}
          autoHideDuration={4000}
          onClose={() => setShowSubmitNotification(false)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert
            onClose={() => setShowSubmitNotification(false)}
            severity="success"
            sx={{ width: '100%' }}
            icon={<CheckIcon />}
          >
            {caseNumber
              ? `Anställningsärende ${caseNumber} har skapats!`
              : 'Anställningsunderlag har skickats in!'}
          </Alert>
        </Snackbar>
      </Container>
    </Box>
  );
}
