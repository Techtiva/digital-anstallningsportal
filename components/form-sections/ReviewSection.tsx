'use client';

import { useFormContext } from 'react-hook-form';
import Grid from '@mui/material/Grid';
import {
  RecruiterReviewSection,
  EmployeeReviewSection,
  EmploymentDetailsReviewSection,
  SalaryReviewSection,
} from '@/components/review';

interface ReviewSectionProps {
  editMode?: boolean;
  basePath?: string;
}

export default function ReviewSection({
  editMode = false,
  basePath = '/employment/new',
}: ReviewSectionProps) {
  const { watch } = useFormContext();
  const formData = watch();

  return (
    <Grid container spacing={3}>
      <Grid size={12}>
        <RecruiterReviewSection
          responsibilityCode={formData.recruiter?.responsibilityCode}
          editPath={editMode ? `${basePath}/step1` : undefined}
        />
      </Grid>

      <Grid size={12}>
        <EmployeeReviewSection
          employee={formData.employee}
          editPath={editMode ? `${basePath}/step2` : undefined}
        />
      </Grid>

      <Grid size={12}>
        <EmploymentDetailsReviewSection
          employmentDetails={formData.employmentDetails}
          editPath={editMode ? `${basePath}/step3` : undefined}
        />
      </Grid>

      <Grid size={12}>
        <SalaryReviewSection
          salaryInfo={formData.salaryInfo}
          editPath={editMode ? `${basePath}/step4` : undefined}
        />
      </Grid>
    </Grid>
  );
}
