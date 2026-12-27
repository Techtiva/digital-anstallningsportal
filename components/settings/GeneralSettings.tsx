'use client';

import { LightMode as LightModeIcon, DarkMode as DarkModeIcon } from '@mui/icons-material';
import {
  Box,
  Paper,
  Typography,
  FormControlLabel,
  FormControl,
  FormLabel,
  RadioGroup,
  Radio,
} from '@mui/material';

interface GeneralSettingsProps {
  theme: string;
  onThemeChange: (theme: string) => void | Promise<void>;
}

export default function GeneralSettings({ theme, onThemeChange }: GeneralSettingsProps) {
  return (
    <Paper elevation={2} sx={{ p: 4, mb: 3 }}>
      <Typography variant="h6" sx={{ fontWeight: 600, mb: 3 }}>
        Övriga inställningar
      </Typography>

      <FormControl component="fieldset" fullWidth>
        <FormLabel component="legend" sx={{ mb: 2 }}>
          Tema
        </FormLabel>
        <RadioGroup value={theme} onChange={(e) => void onThemeChange(e.target.value)}>
          <FormControlLabel
            value="light"
            control={<Radio color="primary" />}
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <LightModeIcon fontSize="small" />
                <Typography>Ljust tema</Typography>
              </Box>
            }
          />
          <FormControlLabel
            value="dark"
            control={<Radio color="primary" />}
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DarkModeIcon fontSize="small" />
                <Typography>Mörkt tema</Typography>
              </Box>
            }
          />
        </RadioGroup>
      </FormControl>
    </Paper>
  );
}
