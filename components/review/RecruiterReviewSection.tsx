'use client';

import { AccountBalance as AccountBalanceIcon } from '@mui/icons-material';
import { Paper } from '@mui/material';
import { useResponsibilityCodes } from '@/hooks/useReferenceData';
import { getResponsibilityCodeName } from '@/lib/reference-data-helpers';
import { InfoRow } from './InfoRow';
import { SectionHeader } from './SectionHeader';

interface RecruiterReviewSectionProps {
  responsibilityCode?: string;
  editPath?: string;
}

export function RecruiterReviewSection({ responsibilityCode, editPath }: RecruiterReviewSectionProps) {
  const { data: responsibilityCodes } = useResponsibilityCodes();

  return (
    <Paper elevation={1} sx={{ p: 3 }}>
      <SectionHeader
        icon={<AccountBalanceIcon />}
        title="Rekryterare"
        step={1}
        color="primary.main"
        editPath={editPath}
      />
      <InfoRow
        label="Ansvarskod"
        value={
          responsibilityCode
            ? getResponsibilityCodeName(responsibilityCodes, responsibilityCode)
            : '-'
        }
      />
    </Paper>
  );
}
