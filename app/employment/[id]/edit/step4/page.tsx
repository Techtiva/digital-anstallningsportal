'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { FormProvider } from 'react-hook-form';
import { StepLayout, StepNavigation, StepNotifications } from '@/components/employment-form';
import SalarySection from '@/components/form-sections/SalarySection';
import { useStepForm } from '@/hooks/useStepForm';
import { canAccessStep } from '@/lib/form-validation';

export default function EditStep4Page() {
  const params = useParams();
  const router = useRouter();
  const caseId = params.id as string;

  const {
    methods,
    formData,
    isSaving,
    showSaveNotification,
    saveError,
    handleSave,
    updateAndNavigate,
    clearSaveNotification,
    clearSaveError,
    setSaveError,
  } = useStepForm({ mode: 'edit', caseId });

  useEffect(() => {
    const access = canAccessStep(4, formData);
    if (!access.canAccess && access.redirectTo) {
      router.replace(`/employment/${caseId}/edit/${access.redirectTo}`);
    }
  }, [formData, router, caseId]);

  const handleNext = async () => {
    const currentData = methods.getValues();

    const monthlySalaryValid = await methods.trigger(['salaryInfo.monthlySalary']);
    if (!monthlySalaryValid) {
      setSaveError('Månadslön är obligatoriskt');
      return;
    }

    const sections = currentData.salaryInfo?.sections || [];

    if (sections.length === 0) {
      setSaveError('Du måste ha minst en konteringsrad');
      return;
    }

    let totalPercentage = 0;

    for (const section of sections) {
      totalPercentage += Number(section.percentage) || 0;

      if (!section.responsibilityCode || section.responsibilityCode.trim() === '') {
        setSaveError('Ansvarskod är obligatoriskt för alla konteringsrader');
        return;
      }
      if (!section.operation || section.operation.trim() === '') {
        setSaveError('Verksamhet är obligatoriskt för alla konteringsrader');
        return;
      }
      if (!section.activity || section.activity.trim() === '') {
        setSaveError('Aktivitet är obligatoriskt för alla konteringsrader');
        return;
      }
    }

    if (totalPercentage !== 100) {
      setSaveError(
        `Summan av konteringsradernas procent måste vara 100% (nuvarande: ${totalPercentage}%)`
      );
      return;
    }

    updateAndNavigate(() => router.push(`/employment/${caseId}/edit/review`));
  };

  const handleBack = () => {
    updateAndNavigate(() => router.push(`/employment/${caseId}/edit/step3`));
  };

  return (
    <FormProvider {...methods}>
      <StepLayout title="Redigera ärende - Steg 4 av 5" subtitle="Lön & Kontering">
        <SalarySection />

        <StepNavigation
          onBack={handleBack}
          onSave={handleSave}
          onNext={handleNext}
          isSaving={isSaving}
          saveLabel="Spara ändringar"
          nextLabel="Granska"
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
