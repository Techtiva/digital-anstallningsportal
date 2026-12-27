'use client';
import ReferenceDataPage from '@/components/admin/ReferenceDataPage';
import { Campaign as CampaignIcon } from '@mui/icons-material';

export default function AdminRecruitmentChannelsPage() {
  return (
    <ReferenceDataPage
      title="Rekryteringsvägar"
      description="Hantera tillgängliga rekryteringsvägar"
      icon={<CampaignIcon sx={{ fontSize: 36 }} />}
      apiBase="/api/admin/recruitment-channels"
      itemsKey="recruitmentChannels"
      nameLabel="Rekryteringsväg"
    />
  );
}
