'use client';

import { useEffect , useState } from 'react';
import { useFormContext } from 'react-hook-form';
import {
  Box,
  Typography,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Paper,
  FormControlLabel,
  Checkbox,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import type { EmploymentForm } from '@/types/employment';

interface WorkTimeType {
  id: number;
  code: string;
  name: string;
  description: string;
}

export default function WorkingHoursSection() {
  const {
    register,
    watch,
    formState: { errors },
  } = useFormContext<EmploymentForm>();
  const [workTimeTypes, setWorkTimeTypes] = useState<WorkTimeType[]>([]);

  const employmentPercentage = watch('employmentDetails.employmentPercentage');
  const exemptFromOvertime = watch('employmentDetails.exemptFromOvertimeCompensation');
  const workTimeTypeCode = watch('employmentDetails.workTimeTypeCode') ?? '';

  useEffect(() => {
    fetch('/api/reference/work-time-types')
      .then((res) => res.json())
      .then((data) => {
        setWorkTimeTypes(data.workTimeTypes ?? []);
      })
      .catch((error) => {
        console.error('Error fetching work time types:', error);
      });
  }, []);

  const isPartTime = employmentPercentage && Number(employmentPercentage) < 100;

  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="h6" gutterBottom>
        Arbetstidsvillkor och sysselsättningsgrad
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Ange sysselsättningsgrad i procent.
      </Typography>

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Grid container spacing={3}>
          <Grid size={{ xs: 3 }}>
            <TextField
              label="Sysselsättningsgrad (%) *"
              inputProps={{ step: '1', min: '1', max: '100' }}
              fullWidth
              defaultValue={100}
              error={Boolean(errors.employmentDetails?.employmentPercentage)}
              helperText={errors.employmentDetails?.employmentPercentage?.message}
              {...register('employmentDetails.employmentPercentage', {
                required: 'Sysselsättningsgrad är obligatoriskt',
                min: { value: 1, message: 'Måste vara minst 1%' },
                max: { value: 100, message: 'Får inte överstiga 100%' },
              })}
            />
          </Grid>

          <Grid size={{ xs: 12 }}>
            <FormControl fullWidth>
              <InputLabel>Välj tidtyp</InputLabel>
              <Select
                label="Ingen särskild tidtyp"
                value={workTimeTypeCode}
                {...register('employmentDetails.workTimeTypeCode')}
                MenuProps={{ disableScrollLock: true }}
              >
                {workTimeTypes.map((type) => (
                  <MenuItem key={type.code} value={type.code}>
                    {type.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 12 }}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={exemptFromOvertime ?? false}
                  {...register('employmentDetails.exemptFromOvertimeCompensation')}
                />
              }
              label="Undantagen från rätt till kompensation för övertidsarbete"
            />
          </Grid>

          {isPartTime && (
            <>
              <Grid size={{ xs: 12 }}>
                <Typography variant="subtitle2" gutterBottom sx={{ mt: 1 }}>
                  Ansökan om deltidsanställning
                </Typography>
              </Grid>

              <Grid size={{ xs: 12 }}>
                <FormControlLabel
                  control={<Checkbox {...register('employmentDetails.partTimeApplication')} />}
                  label="Ansök om deltidsanställning"
                />
              </Grid>

              <Grid size={{ xs: 12 }}>
                <FormControlLabel
                  control={
                    <Checkbox {...register('employmentDetails.adjustmentDueToSicknessBenefit')} />
                  }
                  label="Omreglering till följd av sjukersättning"
                />
              </Grid>
            </>
          )}
        </Grid>
      </Paper>
    </Box>
  );
}
