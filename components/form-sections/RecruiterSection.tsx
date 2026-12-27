'use client';

import { useFormContext } from 'react-hook-form';
import { AccountCircle as AccountCircleIcon, Info as InfoIcon } from '@mui/icons-material';
import {
  Box,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormHelperText,
  Paper,
  Tooltip,
  IconButton,
  CircularProgress,
} from '@mui/material';
import { useResponsibilityCodes } from '@/hooks/useReferenceData';
import type { EmploymentForm } from '@/types/employment';

const RecruiterSection = () => {
  const {
    register,
    watch,
    formState: { errors },
  } = useFormContext<EmploymentForm>();
  const { data: responsibilityCodes, loading, error } = useResponsibilityCodes();
  const selectedCode = watch('recruiter.responsibilityCode') ?? '';

  return (
    <Paper
      elevation={2}
      sx={{
        p: 4,
        bgcolor: 'background.paper',
        borderLeft: '4px solid',
        borderColor: 'primary.main',
      }}
    >
      <Box display="flex" alignItems="center" gap={2} mb={3}>
        <Box
          sx={{
            bgcolor: 'primary.main',
            color: 'white',
            borderRadius: '12px',
            p: 1.5,
            display: 'flex',
          }}
        >
          <AccountCircleIcon sx={{ fontSize: 32 }} />
        </Box>
        <Box sx={{ flex: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="h5" component="h2" sx={{ fontWeight: 600, color: 'primary.main' }}>
              Rekryterare
            </Typography>
            <Tooltip
              title="Ansvarskoden identifierar den rekryterare som ansvarar för anställningsprocessen. Detta används för intern spårning och rapportering."
              arrow
            >
              <IconButton size="small" sx={{ color: 'primary.main' }}>
                <InfoIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
          <Typography variant="body2" color="text.secondary">
            Välj ansvarskod för rekryteraren
          </Typography>
        </Box>
      </Box>

      <FormControl
        fullWidth
        error={Boolean(errors.recruiter?.responsibilityCode)}
        disabled={loading}
      >
        <InputLabel id="responsibility-code-label">Välj ansvarskod *</InputLabel>
        <Select
          labelId="responsibility-code-label"
          label="Välj ansvarskod *"
          value={selectedCode}
          {...register('recruiter.responsibilityCode', {
            required: 'Du måste välja en ansvarskod',
          })}
          aria-describedby="responsibility-code-helper"
          MenuProps={{ disableScrollLock: true }}
          endAdornment={loading && <CircularProgress size={20} sx={{ mr: 2 }} />}
        >
          {(() => {
            if (loading) {
              return <MenuItem disabled>Laddar ansvarskoder...</MenuItem>;
            }
            if (error) {
              return <MenuItem disabled>Kunde inte ladda ansvarskoder</MenuItem>;
            }
            if (responsibilityCodes.length === 0) {
              return <MenuItem disabled>Inga ansvarskoder tillgängliga</MenuItem>;
            }
            return responsibilityCodes.map((code) => (
              <MenuItem key={code.id} value={code.code}>
                {code.displayName}
              </MenuItem>
            ));
          })()}
        </Select>
        <FormHelperText id="responsibility-code-helper">
          {(() => {
            const errorMessage = errors.recruiter?.responsibilityCode?.message as string | undefined;
            if (errorMessage) {
              return errorMessage;
            }
            if (error) {
              return error;
            }
            return 'Ansvarskoden kopplar anställningen till rätt avdelning och budget';
          })()}
        </FormHelperText>
      </FormControl>
    </Paper>
  );
};

export default RecruiterSection;
