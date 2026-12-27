'use client';
import ReferenceDataPage from '@/components/admin/ReferenceDataPage';
import { Schedule as ScheduleIcon } from '@mui/icons-material';

export default function AdminWorkTimeTypesPage() {
  return (
    <ReferenceDataPage
      title="Arbetstidstyper"
      description="Hantera typer av arbetstid"
      icon={<ScheduleIcon sx={{ fontSize: 36 }} />}
      apiBase="/api/admin/work-time-types"
      itemsKey="workTimeTypes"
      nameLabel="Arbetstidstyp"
    />
  );
}
