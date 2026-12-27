'use client';

import {
  Notifications as NotificationsIcon,
  Email as EmailIcon,
} from '@mui/icons-material';
import {
  Box,
  Paper,
  Typography,
  FormControl,
  FormLabel,
  FormGroup,
  FormControlLabel,
  Switch,
  Checkbox,
  Alert,
  Divider,
  TextField,
} from '@mui/material';

interface NotificationSettings {
  system: boolean;
  email: boolean;
  sms: boolean;
  newEmployment: boolean;
  pendingSignature: boolean;
  completed: boolean;
  reminders: boolean;
}

interface NotificationSettingsProps {
  notifications: NotificationSettings;
  emailAddress: string;
  onNotificationToggle: (key: keyof NotificationSettings) => void;
  onEmailChange: (email: string) => void;
}

export default function NotificationSettingsComponent({
  notifications,
  emailAddress,
  onNotificationToggle,
  onEmailChange,
}: NotificationSettingsProps) {
  return (
    <>
      <Paper elevation={2} sx={{ p: 4, mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
          <NotificationsIcon sx={{ fontSize: 28, color: 'primary.main' }} />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Notifieringar
          </Typography>
        </Box>

        <Alert severity="info" sx={{ mb: 3 }}>
          Systemnotifieringar (klockan) är alltid aktiverade och kan inte stängas av. Du kan välja
          att även få notifieringar via e-post och SMS.
        </Alert>

        <FormControl component="fieldset" variant="standard" fullWidth>
          <FormLabel component="legend" sx={{ mb: 2 }}>
            Notifieringskanaler
          </FormLabel>
          <FormGroup>
            <FormControlLabel
              control={<Switch checked={notifications.system} disabled color="primary" />}
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <NotificationsIcon fontSize="small" />
                  <Typography>Systemnotifieringar (kan ej avaktiveras)</Typography>
                </Box>
              }
            />
            <FormControlLabel
              control={
                <Switch
                  checked={notifications.email}
                  onChange={() => onNotificationToggle('email')}
                  color="primary"
                />
              }
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <EmailIcon fontSize="small" />
                  <Typography>E-postnotifieringar</Typography>
                </Box>
              }
            />
          </FormGroup>
        </FormControl>
      </Paper>

      {notifications.email ? (
        <Paper elevation={2} sx={{ p: 4, mb: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 600, mb: 3 }}>
            Kontaktuppgifter för notifieringar
          </Typography>

          <TextField
            fullWidth
            label="E-postadress"
            type="email"
            value={emailAddress ?? ''}
            onChange={(e) => onEmailChange(e.target.value)}
            helperText="E-postadressen där du vill ta emot notifieringar"
          />
        </Paper>
      ) : (
        <></>
      )}
    </>
  );
}
