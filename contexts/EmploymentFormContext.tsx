'use client';

import type { ReactNode} from 'react';
import { createContext, useContext, useState, useCallback, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { DEFAULT_WORK_TIME_TYPE_CODE } from '@/lib/reference-data-helpers';
import type { EmploymentForm as EmploymentFormType } from '@/types/employment';
import type { EmploymentFormContextType } from '@/types/employment-edit';

const defaultFormData: EmploymentFormType = {
  recruiter: {
    responsibilityCode: '',
  },
  employee: {
    personalNumber: '',
    firstName: '',
    lastName: '',
    address: '',
    postalCode: '',
    city: '',
    email: '',
    phone: '',
    recruitmentPath: 'Extern',
  },
  employmentDetails: {
    jobTitle: '',
    employmentType: '',
    startDate: '',
    requiresCriminalRecord: false,
    collectiveAgreement: '',
    salaryType: '',
    regulations: '',
    fullTimeStandard: '',
    employmentLevel: 100,
    workTimeTypeCode: DEFAULT_WORK_TIME_TYPE_CODE,
  },
  salaryInfo: {
    sections: [
      {
        percentage: 100,
        responsibilityCode: '',
        operation: '',
        activity: '',
        project: '',
        object: '',
      },
    ],
  },
  status: 'draft',
  createdAt: new Date(),
  updatedAt: new Date(),
};

// Första konteringsraden är låst till rekryterarens ansvarskod. Regeln hålls i själva formulärdatan,
// så att varje steg som återställer sitt formulär från den (reset(formData)) får med värdet.
function withRecruiterCodeOnFirstSection(data: EmploymentFormType): EmploymentFormType {
  const code = data.recruiter?.responsibilityCode;
  const [first, ...rest] = data.salaryInfo?.sections ?? [];
  if (!code || !first || first.responsibilityCode === code) return data;
  return {
    ...data,
    salaryInfo: { ...data.salaryInfo, sections: [{ ...first, responsibilityCode: code }, ...rest] },
  };
}

const EmploymentFormContext = createContext<EmploymentFormContextType | undefined>(undefined);

export function EmploymentFormProvider({ children }: { children: ReactNode }) {
  const { data: session } = useSession();
  const [formData, setFormData] = useState<EmploymentFormType>(defaultFormData);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  // Refs, inte state: laddfunktionerna får inte byta identitet när laddningen startar/slutar,
  // annars kör sidornas useEffect om dem i en oändlig loop
  const loadingRef = useRef(false);
  // Vad som redan är laddat ('draft:12' / 'case:106'), så att man kan gå tillbaka till steg 1
  // utan att ärendet hämtas om och osparade ändringar skrivs över
  const loadedRef = useRef<string | null>(null);

  const loadDraft = useCallback(
    async (caseId: string) => {
      if (!session) {
        return { success: false, error: 'Not authenticated' };
      }
      const key = `draft:${caseId}`;
      if (loadingRef.current || loadedRef.current === key) {
        return { success: true };
      }

      try {
        loadingRef.current = true;
        setIsLoading(true);
        const response = await fetch(`/api/employment/draft/${caseId}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });

        if (response.ok) {
          const data = await response.json();
          setFormData(withRecruiterCodeOnFirstSection(data.formData));
          setDraftId(data.caseId);
          loadedRef.current = key;
          return { success: true };
        } else {
          const error = await response.json();
          return { success: false, error: error.error ?? 'Failed to load draft' };
        }
      } catch (error) {
        console.error('Failed to load draft from API:', error);
        return { success: false, error: 'Network error' };
      } finally {
        loadingRef.current = false;
        setIsLoading(false);
      }
    },
    [session]
  );

  const saveDraft = useCallback(
    async (dataToSave?: EmploymentFormType) => {
      if (!session || isSaving) {
        return { success: false, error: 'Not authenticated or already saving' };
      }

      // Use the provided data or fall back to the current formData state
      const dataToSubmit = dataToSave ?? formData;

      try {
        setIsSaving(true);
        const response = await fetch('/api/employment/draft', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            draftId,
            formData: dataToSubmit,
          }),
        });

        if (response.ok) {
          const data = await response.json();
          if (data.caseId) {
            setDraftId(data.caseId);
          }
          return { success: true, caseId: data.caseId };
        } else {
          const error = await response.json();
          return { success: false, error: error.error ?? 'Failed to save draft' };
        }
      } catch (error) {
        console.error('Failed to save draft to API:', error);
        return { success: false, error: 'Network error' };
      } finally {
        setIsSaving(false);
      }
    },
    [session, isSaving, draftId, formData]
  );

  const updateFormData = (data: Partial<EmploymentFormType>) => {
    setFormData((prev) =>
      withRecruiterCodeOnFirstSection({
        ...prev,
        ...data,
        updatedAt: new Date(),
      })
    );
  };

  const loadCase = useCallback(
    async (id: string) => {
      if (!session) {
        return { success: false, error: 'Not authenticated' };
      }
      const key = `case:${id}`;
      if (loadingRef.current || loadedRef.current === key) {
        return { success: true };
      }

      try {
        loadingRef.current = true;
        setIsLoading(true);
        const response = await fetch(`/api/cases/${id}/edit`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });

        if (response.ok) {
          const data = await response.json();
          setFormData(withRecruiterCodeOnFirstSection(data.formData));
          setCaseId(data.caseId);
          setIsEditMode(true);
          loadedRef.current = key;
          return { success: true };
        } else {
          const error = await response.json();
          return { success: false, error: error.error ?? 'Failed to load case' };
        }
      } catch (error) {
        console.error('Failed to load case from API:', error);
        return { success: false, error: 'Network error' };
      } finally {
        loadingRef.current = false;
        setIsLoading(false);
      }
    },
    [session]
  );

  const saveCase = useCallback(
    async (dataToSave?: EmploymentFormType) => {
      if (!session || isSaving || !caseId) {
        return { success: false, error: 'Not authenticated, already saving, or no case ID' };
      }

      const dataToSubmit = dataToSave ?? formData;

      try {
        setIsSaving(true);
        const response = await fetch(`/api/cases/${caseId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            formData: dataToSubmit,
          }),
        });

        if (response.ok) {
          const data = await response.json();
          return { success: true, caseId: data.caseId };
        } else {
          const error = await response.json();
          return { success: false, error: error.error ?? 'Failed to save case' };
        }
      } catch (error) {
        console.error('Failed to save case to API:', error);
        return { success: false, error: 'Network error' };
      } finally {
        setIsSaving(false);
      }
    },
    [session, isSaving, caseId, formData]
  );

  const clearFormData = () => {
    loadedRef.current = null;
    setFormData(defaultFormData);
    setDraftId(null);
    setCaseId(null);
    setIsEditMode(false);
  };

  return (
    <EmploymentFormContext.Provider
      value={{
        formData,
        updateFormData,
        clearFormData,
        saveDraft,
        loadDraft,
        loadCase,
        saveCase,
        draftId,
        caseId,
        isSaving,
        isLoading,
        isEditMode,
      }}
    >
      {children}
    </EmploymentFormContext.Provider>
  );
}

export function useEmploymentForm() {
  const context = useContext(EmploymentFormContext);
  if (context === undefined) {
    throw new Error('useEmploymentForm must be used within EmploymentFormProvider');
  }
  return context;
}
