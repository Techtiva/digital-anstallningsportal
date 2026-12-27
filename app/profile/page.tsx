'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  AccountCircle as AccountCircleIcon,
  AdminPanelSettings as AdminIcon,
} from '@mui/icons-material';
import { Paper, Typography, Alert } from '@mui/material';
import { PageLayout } from '@/components/common';
import ProfileSection from '@/components/profile/ProfileSection';
import UserProfileCard from '@/components/profile/UserProfileCard';
import {
  fetchProfile,
  formatDate,
  getRolePermissions,
  parseFullName,
  type ProfileData,
} from '@/lib/profile-api';

export default function ProfilePage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }

    void loadProfile();
  }, [session, status, router]);

  const loadProfile = async () => {
    setLoading(true);
    setError(null);

    const result = await fetchProfile();

    if (result.success && result.data) {
      setProfile(result.data);
    } else if (result.error === 'unauthorized') {
      router.push('/auth/signin');
    } else {
      setError(result.error ?? 'Ett fel uppstod');
    }

    setLoading(false);
  };

  const isLoading = loading || status === 'loading' || !profile;

  if (isLoading) {
    return (
      <PageLayout
        title="Min profil"
        subtitle="Visa dina användaruppgifter och information"
        isLoading={true}
      >
        <div />
      </PageLayout>
    );
  }

  const { firstName, lastName } = parseFullName(profile.name);

  const personalInfoFields = [
    { label: 'E-postadress', value: profile.email },
    { label: 'Användar-ID', value: profile.id },
    { label: 'Medlem sedan', value: formatDate(profile.createdAt) },
  ];

  return (
    <PageLayout
      title="Min profil"
      subtitle="Visa dina användaruppgifter och information"
      error={error}
      onErrorClose={() => setError(null)}
    >
      <Alert severity="info" sx={{ mb: 3 }}>
        Profilinformation hämtas från systemet och kan inte ändras här. Kontakta din
        systemadministratör för att uppdatera dina uppgifter.
      </Alert>

      <UserProfileCard
        firstName={firstName}
        lastName={lastName}
        position={profile.role}
        roles={[profile.roleDescription]}
      />

      <ProfileSection
        title="Personuppgifter"
        icon={<AccountCircleIcon color="primary" />}
        fields={personalInfoFields}
      />

      <Paper
        elevation={2}
        sx={{ p: 4, bgcolor: 'info.light', borderLeft: '4px solid', borderColor: 'info.main' }}
      >
        <Typography variant="body2" sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <AdminIcon fontSize="small" />
          <strong>Behörigheter och roll</strong>
        </Typography>
        <Typography variant="body2" sx={{ mt: 1 }}>
          <strong>Roll:</strong> {profile.role}
        </Typography>
        <Typography variant="body2" sx={{ mt: 1 }}>
          {getRolePermissions(profile.role)}
        </Typography>
      </Paper>
    </PageLayout>
  );
}
