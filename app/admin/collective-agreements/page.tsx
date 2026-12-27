'use client';
import ReferenceDataPage from '@/components/admin/ReferenceDataPage';
import { Handshake as HandshakeIcon } from '@mui/icons-material';

export default function AdminCollectiveAgreementsPage() {
  return (
    <ReferenceDataPage
      title="Kollektivavtal"
      description="Hantera tillgängliga kollektivavtal"
      icon={<HandshakeIcon sx={{ fontSize: 36 }} />}
      apiBase="/api/admin/collective-agreements"
      itemsKey="collectiveAgreements"
      nameLabel="Kollektivavtal"
    />
  );
}
