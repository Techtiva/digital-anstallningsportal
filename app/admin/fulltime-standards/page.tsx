'use client';
import ReferenceDataPage from '@/components/admin/ReferenceDataPage';
import { AccessTime as AccessTimeIcon } from '@mui/icons-material';

export default function AdminFulltimeStandardsPage() {
  return (
    <ReferenceDataPage
      title="Heltidsmått"
      description="Hantera tillgängliga heltidsmått (timmar per vecka)"
      icon={<AccessTimeIcon sx={{ fontSize: 36 }} />}
      apiBase="/api/admin/fulltime-standards"
      itemsKey="fulltimeStandards"
      nameLabel="Heltidsmått"
      extraFields={[{ key: 'hoursPerWeek', label: 'Timmar/vecka', type: 'number' }]}
    />
  );
}
