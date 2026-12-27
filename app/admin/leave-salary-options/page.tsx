'use client';
import ReferenceDataPage from '@/components/admin/ReferenceDataPage';
import { BeachAccess as BeachAccessIcon } from '@mui/icons-material';

export default function AdminLeaveSalaryOptionsPage() {
  return (
    <ReferenceDataPage
      title="Ferie, uppehålls- och semesterlön"
      description="Hantera valbara alternativ för löneutbetalning under ledighet"
      icon={<BeachAccessIcon sx={{ fontSize: 36 }} />}
      apiBase="/api/admin/leave-salary-options"
      itemsKey="leaveSalaryOptions"
      nameLabel="Alternativ"
    />
  );
}
