import { useState, useEffect } from 'react';
import type {
  ResponsibilityCode,
  Position,
  EmploymentType,
  TemporaryEmploymentType,
  CollectiveAgreement,
  SalaryType,
  FulltimeStandard,
  LeaveSalaryOption,
  Regulation,
  RecruitmentChannel,
} from '@/types/reference';

interface WorkTimeType {
  code: string;
  name: string;
}

interface RegisterExtractType {
  id: number;
  code: string;
  name: string;
}

interface SalarySupplementNote {
  id: number;
  code: string;
  name: string;
}

interface UseReferenceDataReturn<T> {
  data: T[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

/**
 * Generic hook for fetching reference data
 */
function useReferenceDataGeneric<T>(endpoint: string, dataKey: string): UseReferenceDataReturn<T> {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(endpoint);

      if (!response.ok) {
        throw new Error(`Kunde inte hämta data från ${endpoint}`);
      }

      const result = await response.json();
      setData(result[dataKey] ?? []);
    } catch (err) {
      console.error(`Error fetching ${endpoint}:`, err);
      setError(err instanceof Error ? err.message : 'Ett fel uppstod');
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, [endpoint]);

  return { data, loading, error, refetch: fetchData };
}

/**
 * Hook for fetching responsibility codes
 */
export function useResponsibilityCodes() {
  return useReferenceDataGeneric<ResponsibilityCode>(
    '/api/reference/responsibility-codes',
    'responsibilityCodes'
  );
}

/**
 * Hook for fetching positions
 */
export function usePositions() {
  return useReferenceDataGeneric<Position>('/api/reference/positions', 'positions');
}

/**
 * Hook for fetching employment types
 */
export function useEmploymentTypes() {
  return useReferenceDataGeneric<EmploymentType>(
    '/api/reference/employment-types',
    'employmentTypes'
  );
}

/**
 * Hook for fetching temporary employment types
 */
export function useTemporaryEmploymentTypes() {
  return useReferenceDataGeneric<TemporaryEmploymentType>(
    '/api/reference/temporary-employment-types',
    'temporaryEmploymentTypes'
  );
}

/**
 * Hook for fetching collective agreements
 */
export function useCollectiveAgreements() {
  return useReferenceDataGeneric<CollectiveAgreement>(
    '/api/reference/collective-agreements',
    'collectiveAgreements'
  );
}

/**
 * Hook for fetching salary types
 */
export function useSalaryTypes() {
  return useReferenceDataGeneric<SalaryType>('/api/reference/salary-types', 'salaryTypes');
}

/**
 * Hook for fetching fulltime standards
 */
export function useFulltimeStandards() {
  return useReferenceDataGeneric<FulltimeStandard>(
    '/api/reference/fulltime-standards',
    'fulltimeStandards'
  );
}

/**
 * Hook for fetching leave salary options
 */
export function useLeaveSalaryOptions() {
  return useReferenceDataGeneric<LeaveSalaryOption>(
    '/api/reference/leave-salary-options',
    'leaveSalaryOptions'
  );
}

/**
 * Hook for fetching regulations
 */
export function useRegulations() {
  return useReferenceDataGeneric<Regulation>('/api/reference/regulations', 'regulations');
}

/**
 * Hook for fetching recruitment channels
 */
export function useRecruitmentChannels() {
  return useReferenceDataGeneric<RecruitmentChannel>(
    '/api/reference/recruitment-channels',
    'recruitmentChannels'
  );
}

/**
 * Hook for fetching work time types
 */
export function useWorkTimeTypes() {
  return useReferenceDataGeneric<WorkTimeType>('/api/reference/work-time-types', 'workTimeTypes');
}

/**
 * Hook for fetching register extract types
 */
export function useRegisterExtractTypes() {
  return useReferenceDataGeneric<RegisterExtractType>(
    '/api/reference/register-extract-types',
    'registerExtractTypes'
  );
}

/**
 * Hook for fetching salary supplement notes
 */
export function useSalarySupplementNotes() {
  return useReferenceDataGeneric<SalarySupplementNote>(
    '/api/reference/salary-supplement-notes',
    'salarySupplementNotes'
  );
}

/**
 * Hook for fetching all reference data in parallel
 * Useful for preloading all data at once
 */
export function useAllReferenceData() {
  const responsibilityCodes = useResponsibilityCodes();
  const positions = usePositions();
  const employmentTypes = useEmploymentTypes();
  const temporaryEmploymentTypes = useTemporaryEmploymentTypes();
  const collectiveAgreements = useCollectiveAgreements();
  const salaryTypes = useSalaryTypes();
  const fulltimeStandards = useFulltimeStandards();
  const leaveSalaryOptions = useLeaveSalaryOptions();
  const regulations = useRegulations();
  const recruitmentChannels = useRecruitmentChannels();

  const loading =
    responsibilityCodes.loading ??
    positions.loading ??
    employmentTypes.loading ??
    temporaryEmploymentTypes.loading ??
    collectiveAgreements.loading ??
    salaryTypes.loading ??
    fulltimeStandards.loading ??
    leaveSalaryOptions.loading ??
    regulations.loading ??
    recruitmentChannels.loading;

  const error =
    responsibilityCodes.error ??
    positions.error ??
    employmentTypes.error ??
    temporaryEmploymentTypes.error ??
    collectiveAgreements.error ??
    salaryTypes.error ??
    fulltimeStandards.error ??
    leaveSalaryOptions.error ??
    regulations.error ??
    recruitmentChannels.error;

  return {
    responsibilityCodes: responsibilityCodes.data,
    positions: positions.data,
    employmentTypes: employmentTypes.data,
    temporaryEmploymentTypes: temporaryEmploymentTypes.data,
    collectiveAgreements: collectiveAgreements.data,
    salaryTypes: salaryTypes.data,
    fulltimeStandards: fulltimeStandards.data,
    leaveSalaryOptions: leaveSalaryOptions.data,
    regulations: regulations.data,
    recruitmentChannels: recruitmentChannels.data,
    loading,
    error,
  };
}
