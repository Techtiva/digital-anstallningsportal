'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormProvider } from 'react-hook-form';
import { AutoFixHigh as TemplateIcon } from '@mui/icons-material';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { StepLayout, StepNavigation, StepNotifications } from '@/components/employment-form';
import RecruiterSection from '@/components/form-sections/RecruiterSection';
import { UseTemplateDialog } from '@/components/templates/UseTemplateDialog';
import { useEmploymentForm } from '@/contexts/EmploymentFormContext';
import { useStepForm } from '@/hooks/useStepForm';
import type { EmploymentTemplate } from '@/lib/templates/db';
import { applyTemplateData } from '@/lib/templates/fields';

function Step1Content() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const draftId = searchParams.get('draft');
  const [templateOpen, setTemplateOpen] = useState(false);
  const [appliedTemplate, setAppliedTemplate] = useState<string | null>(null);
  const { updateFormData } = useEmploymentForm();

  const {
    methods,
    isSaving,
    isLoading,
    showSaveNotification,
    saveError,
    loadError,
    handleSave,
    updateAndNavigate,
    loadDraftData,
    clearSaveNotification,
    clearSaveError,
    clearLoadError,
  } = useStepForm();

  useEffect(() => {
    if (draftId) {
      void loadDraftData(draftId);
    }
  }, [draftId, loadDraftData]);

  const handleNext = async () => {
    const isValid = await methods.trigger(['recruiter.responsibilityCode']);
    if (isValid) {
      updateAndNavigate(() => router.push('/employment/new/step2'));
    }
  };

  // Mallens uppgifter läggs över det som redan fyllts i; övriga fält lämnas orörda
  const applyTemplate = (template: EmploymentTemplate) => {
    updateFormData(applyTemplateData(methods.getValues(), template.formData));
    setAppliedTemplate(template.name);
    setTemplateOpen(false);
  };

  if (isLoading) {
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
    <FormProvider {...methods}>
      <StepLayout
        title={draftId ? 'Redigera utkast - Steg 1 av 5' : 'Ny anställning - Steg 1 av 5'}
        subtitle="Rekryterare"
        error={loadError}
        onErrorClose={clearLoadError}
      >
        <Box sx={{ mb: 3 }}>
          <Button
            variant="outlined"
            startIcon={<TemplateIcon />}
            onClick={() => setTemplateOpen(true)}
            size="large"
          >
            Använd mall
          </Button>
          {appliedTemplate && (
            <Alert severity="success" onClose={() => setAppliedTemplate(null)} sx={{ mt: 2 }}>
              Uppgifterna från mallen &quot;{appliedTemplate}&quot; är ifyllda. Granska dem i varje steg.
            </Alert>
          )}
        </Box>

        <RecruiterSection />

        <UseTemplateDialog
          open={templateOpen}
          onClose={() => setTemplateOpen(false)}
          onApply={applyTemplate}
        />

        <StepNavigation
          onBack={() => router.push('/')}
          onSave={handleSave}
          onNext={handleNext}
          isSaving={isSaving}
          isFirstStep
        />

        <StepNotifications
          showSuccess={showSaveNotification}
          onSuccessClose={clearSaveNotification}
          error={saveError}
          onErrorClose={clearSaveError}
        />
      </StepLayout>
    </FormProvider>
  );
}

export default function Step1Page() {
  return (
    <Suspense
      fallback={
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
      }
    >
      <Step1Content />
    </Suspense>
  );
}
