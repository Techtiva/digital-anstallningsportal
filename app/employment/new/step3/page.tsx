'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FormProvider } from 'react-hook-form';
import { StepLayout, StepNavigation, StepNotifications } from '@/components/employment-form';
import EmploymentDetailsSection from '@/components/form-sections/EmploymentDetailsSection';
import { useStepForm } from '@/hooks/useStepForm';
import { canAccessStep } from '@/lib/form-validation';
import type { EmploymentForm } from '@/types/employment';
import type { FieldPath } from 'react-hook-form';

export default function Step3Page() {
  const router = useRouter();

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
  } = useStepForm();

  useEffect(() => {
    const access = canAccessStep(3, formData);
    if (!access.canAccess && access.redirectTo) {
      router.replace(`/employment/new/${access.redirectTo}`);
    }
  }, [formData, router]);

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
      updateAndNavigate(() => router.push('/employment/new/step4'));
    } else {
      setSaveError('Vänligen fyll i alla obligatoriska fält');
    }
  };

  const handleBack = () => {
    updateAndNavigate(() => router.push('/employment/new/step2'));
  };

  return (
    <FormProvider {...methods}>
      <StepLayout title="Ny anställning - Steg 3 av 5" subtitle="Anställningsuppgifter">
        <EmploymentDetailsSection />

        <StepNavigation
          onBack={handleBack}
          onSave={handleSave}
          onNext={handleNext}
          isSaving={isSaving}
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
