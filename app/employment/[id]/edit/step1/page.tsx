'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { FormProvider } from 'react-hook-form';
import { StepLayout, StepNavigation, StepNotifications } from '@/components/employment-form';
import RecruiterSection from '@/components/form-sections/RecruiterSection';
import { useStepForm } from '@/hooks/useStepForm';

export default function EditStep1Page() {
  const params = useParams();
  const router = useRouter();
  const caseId = params.id as string;

  const {
    methods,
    isLoading,
    isSaving,
    showSaveNotification,
    saveError,
    loadError,
    handleSave,
    updateAndNavigate,
    loadCaseData,
    clearSaveNotification,
    clearSaveError,
    clearLoadError,
  } = useStepForm({ mode: 'edit', caseId });

  useEffect(() => {
    if (caseId) {
      loadCaseData(caseId);
    }
  }, [caseId, loadCaseData]);

  const handleNext = async () => {
    const isValid = await methods.trigger(['recruiter.responsibilityCode']);

    if (isValid) {
      updateAndNavigate(() => router.push(`/employment/${caseId}/edit/step2`));
    }
  };

  const handleBack = () => {
    router.push(`/employment/${caseId}`);
  };

  return (
    <FormProvider {...methods}>
      <StepLayout
        title="Redigera ärende - Steg 1 av 5"
        subtitle="Rekryterare"
        error={loadError}
        onErrorClose={clearLoadError}
        isLoading={isLoading}
      >
        <RecruiterSection />

        <StepNavigation
          onBack={handleBack}
          onSave={handleSave}
          onNext={handleNext}
          isSaving={isSaving}
          saveLabel="Spara ändringar"
          showBackToCase={true}
        />

        <StepNotifications
          showSuccess={showSaveNotification}
          successMessage="Ändringar sparade!"
          onSuccessClose={clearSaveNotification}
          error={saveError}
          onErrorClose={clearSaveError}
        />
      </StepLayout>
    </FormProvider>
  );
}
