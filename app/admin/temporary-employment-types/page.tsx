'use client';
import ReferenceDataPage from '@/components/admin/ReferenceDataPage';
import { EventBusy as EventBusyIcon } from '@mui/icons-material';

export default function AdminTemporaryEmploymentTypesPage() {
  return (
    <ReferenceDataPage
      title="Tidsbegränsade anställningsformer"
      description="Hantera undertyper för tidsbegränsade anställningar"
      icon={<EventBusyIcon sx={{ fontSize: 36 }} />}
      apiBase="/api/admin/temporary-employment-types"
      itemsKey="temporaryEmploymentTypes"
      nameLabel="Anställningsform"
    />
  );
}
