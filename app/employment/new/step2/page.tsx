'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FormProvider } from 'react-hook-form';
import { StepLayout, StepNavigation, StepNotifications } from '@/components/employment-form';
import EmployeeSection from '@/components/form-sections/EmployeeSection';
import { useStepForm } from '@/hooks/useStepForm';
import { canAccessStep } from '@/lib/form-validation';

export default function Step2Page() {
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
    const access = canAccessStep(2, formData);
    if (!access.canAccess && access.redirectTo) {
      router.replace(`/employment/new/${access.redirectTo}`);
    }
  }, [formData, router]);

  const handleNext = async () => {
    const currentData = methods.getValues();

    if (!currentData.employee?.firstName || !currentData.employee?.lastName) {
      setSaveError(
        'Fyll i arbetstagarens personuppgifter innan du går vidare'
      );
      return;
    }

    const isValid = await methods.trigger([
      'employee.personalNumber',
      'employee.firstName',
      'employee.lastName',
      'employee.address',
      'employee.postalCode',
      'employee.city',
      'employee.email',
      'employee.phone',
      'employee.recruitmentPath',
    ]);

    if (isValid) {
      updateAndNavigate(() => router.push('/employment/new/step3'));
    } else {
      setSaveError('Vänligen fyll i alla obligatoriska fält');
    }
  };

  const handleBack = () => {
    updateAndNavigate(() => router.push('/employment/new/step1'));
  };

  return (
    <FormProvider {...methods}>
      <StepLayout title="Ny anställning - Steg 2 av 5" subtitle="Arbetstagare">
        <EmployeeSection />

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
