'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Save as SaveIcon, Settings as SettingsIcon } from '@mui/icons-material';
import { Box, Button, Snackbar, Alert } from '@mui/material';
import { useColorScheme } from '@mui/material/styles';
import { PageLayout } from '@/components/common';
import GeneralSettings from '@/components/settings/GeneralSettings';
import NotificationSettingsComponent from '@/components/settings/NotificationSettings';
import { fetchSettings, isThemeMode, saveSettings, saveThemePreference } from '@/lib/settings-api';
import type { NotificationSettings, UserSettings } from '@/types/settings';

export default function SettingsPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const { setMode } = useColorScheme();
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [showSaveNotification, setShowSaveNotification] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }

    void loadSettings();
  }, [session, status, router]);

  const loadSettings = async () => {
    setLoading(true);
    setError(null);

    const result = await fetchSettings(session?.user?.email);

    if (result.success && result.data) {
      setSettings(result.data);
    } else if (result.error === 'unauthorized') {
      router.push('/auth/signin');
    } else {
      setError(result.error ?? 'Ett fel uppstod');
    }

    setLoading(false);
  };

  const handleSave = async () => {
    if (!settings) return;

    setSaving(true);
    setError(null);

    const result = await saveSettings(settings);

    if (result.success) {
      setShowSaveNotification(true);
    } else {
      setError(result.error ?? 'Ett fel uppstod');
    }

    setSaving(false);
  };

  const handleNotificationToggle = (key: keyof NotificationSettings) => {
    if (key === 'system') return;
    if (!settings) return;

    setSettings((prev) => ({
      ...prev!,
      notifications: {
        ...prev!.notifications,
        [key]: !prev!.notifications[key],
      },
    }));
  };

  const handleEmailChange = (email: string) => {
    if (!settings) return;
    setSettings((prev) => ({
      ...prev!,
      emailAddress: email,
    }));
  };

  // Temat slår igenom direkt och sparas utan att resten av formuläret behöver sparas
  const handleThemeChange = async (theme: string) => {
    if (!settings || !isThemeMode(theme)) return;
    setSettings((prev) => ({
      ...prev!,
      theme: theme,
    }));
    setMode(theme);

    const result = await saveThemePreference(theme);
    if (!result.success) {
      setError(result.error ?? 'Kunde inte spara tema');
    }
  };

  if (loading || status === 'loading' || !settings) {
    return (
      <PageLayout
        title="Inställningar"
        subtitle="Hantera dina preferenser och notifieringsinställningar"
        titleIcon={<SettingsIcon sx={{ fontSize: 40, color: 'primary.main' }} />}
        isLoading={true}
      >
        <div />
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Inställningar"
      subtitle="Hantera dina preferenser och notifieringsinställningar"
      titleIcon={<SettingsIcon sx={{ fontSize: 40, color: 'primary.main' }} />}
      error={error}
      onErrorClose={() => setError(null)}
    >
      <NotificationSettingsComponent
        notifications={settings.notifications}
        emailAddress={settings.emailAddress}
        onNotificationToggle={handleNotificationToggle}
        onEmailChange={handleEmailChange}
      />

      <GeneralSettings theme={settings.theme} onThemeChange={handleThemeChange} />

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 4 }}>
        <Button
          variant="contained"
          size="large"
          startIcon={<SaveIcon />}
          onClick={handleSave}
          disabled={saving}
          sx={{ minWidth: 150 }}
        >
          {saving ? 'Sparar...' : 'Spara ändringar'}
        </Button>
      </Box>

      <Snackbar
        open={showSaveNotification}
        autoHideDuration={3000}
        onClose={() => setShowSaveNotification(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setShowSaveNotification(false)}
          severity="success"
          sx={{ width: '100%' }}
        >
          Inställningarna har sparats!
        </Alert>
      </Snackbar>
    </PageLayout>
  );
}
