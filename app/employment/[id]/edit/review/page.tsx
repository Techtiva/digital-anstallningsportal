'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { FormProvider, useForm } from 'react-hook-form';
import { NavigateBefore, Check as CheckIcon, Info as InfoIcon } from '@mui/icons-material';
import { Box, Container, Button, Paper, Typography, Alert, Snackbar } from '@mui/material';
import ReviewSection from '@/components/form-sections/ReviewSection';
import { useEmploymentForm } from '@/contexts/EmploymentFormContext';
import { canAccessStep } from '@/lib/form-validation';

export default function EditReviewPage() {
  const params = useParams();
  const router = useRouter();
  const caseId = params.id as string;
  const { formData, updateFormData, saveCase, isSaving } = useEmploymentForm();
  const [error, setError] = useState<string | null>(null);
  const [showSaveNotification, setShowSaveNotification] = useState(false);

  const methods = useForm({
    mode: 'onBlur',
    defaultValues: formData,
  });

  // Validera åtkomst till detta steg (endast vid första renderingen)
  useEffect(() => {
    const access = canAccessStep(5, formData);
    if (!access.canAccess && access.redirectTo) {
      router.replace(`/employment/${caseId}/edit/${access.redirectTo}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    methods.reset(formData);
  }, [formData]);

  const handleSubmit = async () => {
    const currentData = methods.getValues();
    updateFormData(currentData);

    const result = await saveCase(currentData);
    if (result.success) {
      setShowSaveNotification(true);
      // Redirect to case detail page after a short delay
      setTimeout(() => {
        router.push(`/employment/${caseId}`);
      }, 1500);
    } else {
      setError(result.error ?? 'Ett fel uppstod vid sparning');
    }
  };

  const handleBack = () => {
    const currentData = methods.getValues();
    updateFormData(currentData);
    router.push(`/employment/${caseId}/edit/step4`);
  };

  return (
    <FormProvider {...methods}>
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 6 }}>
        <Container maxWidth="lg">
          <Box sx={{ mb: 4 }}>
            <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 600 }}>
              Redigera ärende - Steg 5 av 5
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Granska och spara ändringar
            </Typography>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          <Alert severity="info" icon={<InfoIcon />} sx={{ mb: 3 }}>
            Kontrollera att all information är korrekt innan du sparar ändringarna. Du kan gå
            tillbaka och redigera tidigare steg om du behöver göra ändringar.
          </Alert>

          <ReviewSection editMode={true} basePath={`/employment/${caseId}/edit`} />

          <Paper elevation={3} sx={{ p: 3, mt: 4 }}>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 2,
              }}
            >
              <Button
                onClick={handleBack}
                startIcon={<NavigateBefore />}
                size="large"
                disabled={isSaving}
              >
                Tillbaka
              </Button>

              <Button
                onClick={handleSubmit}
                variant="contained"
                color="success"
                startIcon={<CheckIcon />}
                disabled={isSaving}
                size="large"
              >
                {isSaving ? 'Sparar ändringar...' : 'Spara ändringar'}
              </Button>
            </Box>
          </Paper>

          <Snackbar
            open={showSaveNotification}
            autoHideDuration={3000}
            onClose={() => setShowSaveNotification(false)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          >
            <Alert
              onClose={() => setShowSaveNotification(false)}
              severity="success"
              sx={{ width: '100%' }}
              icon={<CheckIcon />}
            >
              Ärendet har uppdaterats!
            </Alert>
          </Snackbar>
        </Container>
      </Box>
    </FormProvider>
  );
}
