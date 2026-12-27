'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useForm } from 'react-hook-form';
import { useEmploymentForm } from '@/contexts/EmploymentFormContext';
import type { EmploymentForm } from '@/types/employment';

interface UseStepFormOptions {
  mode?: 'new' | 'edit';
  caseId?: string;
}

export function useStepForm({ mode = 'new', caseId }: UseStepFormOptions = {}) {
  const {
    formData,
    updateFormData,
    saveDraft,
    saveCase,
    loadDraft,
    loadCase,
    isSaving,
    isLoading,
  } = useEmploymentForm();

  const { status: sessionStatus } = useSession();
  const [showSaveNotification, setShowSaveNotification] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const methods = useForm<EmploymentForm>({
    mode: 'onBlur',
    defaultValues: formData,
  });

  // Sync form with context data
  useEffect(() => {
    methods.reset(formData);
  }, [formData, methods]);

  // Load draft (for new flow with draft parameter). Waits for the session; the context skips
  // a load that is already running or done, so pages may call this from an effect freely.
  const loadDraftData = useCallback(
    async (draftId: string) => {
      if (sessionStatus !== 'authenticated') return;
      const result = await loadDraft(draftId);
      setLoadError(result.success ? null : (result.error ?? 'Ett fel uppstod vid laddning av utkast'));
    },
    [loadDraft, sessionStatus]
  );

  // Load case (for edit flow)
  const loadCaseData = useCallback(
    async (id: string) => {
      if (sessionStatus !== 'authenticated') return;
      const result = await loadCase(id);
      setLoadError(result.success ? null : (result.error ?? 'Ett fel uppstod vid laddning av ärende'));
    },
    [loadCase, sessionStatus]
  );

  // Save handler
  const handleSave = useCallback(async () => {
    const currentData = methods.getValues();
    updateFormData(currentData);

    const saveFunction = mode === 'edit' ? saveCase : saveDraft;
    const result = await saveFunction(currentData);

    if (result.success) {
      setShowSaveNotification(true);
      setSaveError(null);
    } else {
      setSaveError(result.error ?? 'Ett fel uppstod vid sparning');
    }

    return result;
  }, [methods, updateFormData, saveDraft, saveCase, mode]);

  // Update form data and navigate
  const updateAndNavigate = useCallback(
    (navigate: () => void) => {
      const currentData = methods.getValues();
      updateFormData(currentData);
      navigate();
    },
    [methods, updateFormData]
  );

  // Clear notifications
  const clearSaveNotification = useCallback(() => {
    setShowSaveNotification(false);
  }, []);

  const clearSaveError = useCallback(() => {
    setSaveError(null);
  }, []);

  const clearLoadError = useCallback(() => {
    setLoadError(null);
  }, []);

  return {
    methods,
    formData,
    isSaving,
    isLoading,
    showSaveNotification,
    saveError,
    loadError,
    handleSave,
    updateAndNavigate,
    loadDraftData,
    loadCaseData,
    clearSaveNotification,
    clearSaveError,
    clearLoadError,
    setSaveError,
  };
}
