'use client';

import { Snackbar, Alert } from '@mui/material';

interface StepNotificationsProps {
  showSuccess: boolean;
  successMessage?: string;
  onSuccessClose: () => void;
  error: string | null;
  onErrorClose: () => void;
}

export function StepNotifications({
  showSuccess,
  successMessage = 'Utkast sparat!',
  onSuccessClose,
  error,
  onErrorClose,
}: StepNotificationsProps) {
  return (
    <>
      <Snackbar
        open={showSuccess}
        autoHideDuration={3000}
        onClose={onSuccessClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={onSuccessClose} severity="success" sx={{ width: '100%' }}>
          {successMessage}
        </Alert>
      </Snackbar>

      <Snackbar
        open={Boolean(error)}
        autoHideDuration={5000}
        onClose={onErrorClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={onErrorClose} severity="error" sx={{ width: '100%' }}>
          {error}
        </Alert>
      </Snackbar>
    </>
  );
}
