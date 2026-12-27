'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { FormProvider } from 'react-hook-form';
import { StepLayout, StepNavigation, StepNotifications } from '@/components/employment-form';
import EmploymentDetailsSection from '@/components/form-sections/EmploymentDetailsSection';
import { useStepForm } from '@/hooks/useStepForm';
import { canAccessStep } from '@/lib/form-validation';
import type { EmploymentForm } from '@/types/employment';
import type { FieldPath } from 'react-hook-form';

export default function EditStep3Page() {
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
    const access = canAccessStep(3, formData);
    if (!access.canAccess && access.redirectTo) {
      router.replace(`/employment/${caseId}/edit/${access.redirectTo}`);
    }
  }, [formData, router, caseId]);

  const handleNext = async () => {
    const currentData = methods.getValues();

    const employmentType = currentData.employmentDetails?.employmentType;
    const isLimitedEmployment = employmentType && employmentType !== 'PERMANENT';

    const fieldsToValidate: FieldPath<EmploymentForm>[] = [
      'employmentDetails.jobTitle',
      'employmentDetails.employmentType',
      'employmentDetails.startDate',
      'employmentDetails.holidayType',
      'employmentDetails.collectiveAgreement',
      'employmentDetails.salaryType',
      'employmentDetails.regulations',
      'employmentDetails.fullTimeStandard',
    ];

    if (isLimitedEmployment) {
      fieldsToValidate.push('employmentDetails.endDate');
    }

    const isValid = await methods.trigger(fieldsToValidate);

    if (isValid) {
      updateAndNavigate(() => router.push(`/employment/${caseId}/edit/step4`));
    } else {
      setSaveError('Vänligen fyll i alla obligatoriska fält');
    }
  };

  const handleBack = () => {
    updateAndNavigate(() => router.push(`/employment/${caseId}/edit/step2`));
  };

  return (
    <FormProvider {...methods}>
      <StepLayout title="Redigera ärende - Steg 3 av 5" subtitle="Anställningsuppgifter">
        <EmploymentDetailsSection />

        <StepNavigation
          onBack={handleBack}
          onSave={handleSave}
          onNext={handleNext}
          isSaving={isSaving}
          saveLabel="Spara ändringar"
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
