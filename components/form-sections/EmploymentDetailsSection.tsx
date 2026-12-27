'use client';

import { useFormContext } from 'react-hook-form';
import { Work as WorkIcon } from '@mui/icons-material';
import {
  Box,
  Typography,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormHelperText,
  FormLabel,
  RadioGroup,
  FormControlLabel,
  Radio,
  Paper,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import {
  usePositions,
  useEmploymentTypes,
  useCollectiveAgreements,
  useSalaryTypes,
  useRegulations,
  useFulltimeStandards,
  useLeaveSalaryOptions,
} from '@/hooks/useReferenceData';
import type { EmploymentForm } from '@/types/employment';
import SelectedUnitDisplay from '../SelectedUnitDisplay';
import WorkingHoursSection from '../WorkingHoursSection';

// Hardcoded options that don't exist in database yet
const PART_TIME_REASONS = [
  { value: 'sjukersättning', label: 'Omreglering på grund av sjukersättning' },
  { value: 'ansökan', label: 'Ansökan om deltidsanställning' },
];

const EmploymentDetailsSection = () => {
  const {
    register,
    watch,
    formState: { errors },
  } = useFormContext<EmploymentForm>();

  // Fetch reference data from APIs
  const { data: positions, loading: loadingPositions } = usePositions();
  const { data: employmentTypes, loading: loadingEmploymentTypes } = useEmploymentTypes();
  const { data: collectiveAgreements, loading: loadingAgreements } = useCollectiveAgreements();
  const { data: salaryTypes, loading: loadingSalaryTypes } = useSalaryTypes();
  const { data: regulations, loading: loadingRegulations } = useRegulations();
  const { data: fulltimeStandards, loading: loadingStandards } = useFulltimeStandards();
  const { data: leaveSalaryOptions, loading: loadingLeaveOptions } = useLeaveSalaryOptions();

  // Watch all form values for persistence
  // Always use empty string as fallback to avoid controlled/uncontrolled warning
  const jobTitle = watch('employmentDetails.jobTitle') ?? '';
  const employmentType = watch('employmentDetails.employmentType') ?? '';
  const employmentLevel = watch('employmentDetails.employmentLevel');
  const collectiveAgreement = watch('employmentDetails.collectiveAgreement') ?? '';
  const salaryType = watch('employmentDetails.salaryType') ?? '';
  const regulationsValue = watch('employmentDetails.regulations') ?? '';
  const fullTimeStandard = watch('employmentDetails.fullTimeStandard') ?? '';

  // Find the "Visstid" employment type ID
  const isLimitedEmployment =
    employmentTypes.find((t) => t.id === Number(employmentType))?.code !== 'PERMANENT';

  // Check if limited employment type is "Vikariat"
  const vikariatType = employmentTypes.find((type) => type.code === 'TEMPORARY_SUBSTITUTE');
  const isVikariat = Number(employmentType) === vikariatType?.id;

  const isPartTime = employmentLevel && employmentLevel < 100;

  return (
    <Paper
      elevation={2}
      sx={{
        p: 4,
        bgcolor: 'background.paper',
        borderLeft: '4px solid',
        borderColor: 'warning.main',
      }}
    >
      <SelectedUnitDisplay />

      <Box display="flex" alignItems="center" gap={2} mb={3}>
        <Box
          sx={{
            bgcolor: 'warning.main',
            color: 'white',
            borderRadius: '12px',
            p: 1.5,
            display: 'flex',
          }}
        >
          <WorkIcon sx={{ fontSize: 32 }} />
        </Box>
        <Box>
          <Typography variant="h5" component="h2" sx={{ fontWeight: 600, color: 'warning.main' }}>
            Anställningsuppgifter
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Fyll i detaljer om anställningen
          </Typography>
        </Box>
      </Box>

      <Grid container spacing={3}>
        {/* Anställningstitel */}
        <Grid size={12}>
          <FormControl
            fullWidth
            error={Boolean(errors.employmentDetails?.jobTitle)}
            disabled={loadingPositions}
          >
            <InputLabel>Anställningstitel *</InputLabel>
            <Select
              label="Anställningstitel *"
              value={jobTitle}
              {...register('employmentDetails.jobTitle', {
                required: 'Du måste välja en anställningstitel',
              })}
              MenuProps={{ disableScrollLock: true }}
            >
              {(() => {
                if (loadingPositions) {
                  return <MenuItem disabled>Laddar befattningar...</MenuItem>;
                }
                if (positions.length === 0) {
                  return <MenuItem disabled>Inga befattningar tillgängliga</MenuItem>;
                }
                return positions.map((position) => (
                  <MenuItem key={position.id} value={position.name}>
                    {position.name}
                  </MenuItem>
                ));
              })()}
            </Select>
            {errors.employmentDetails?.jobTitle && (
              <FormHelperText>
                {errors?.employmentDetails?.jobTitle?.message as string}
              </FormHelperText>
            )}
          </FormControl>
        </Grid>

        {/* Anställningsform */}
        <Grid size={12}>
          <FormControl
            fullWidth
            error={Boolean(errors.employmentDetails?.employmentType)}
            disabled={loadingEmploymentTypes}
          >
            <InputLabel>Anställningsform *</InputLabel>
            <Select
              label="Anställningsform *"
              value={employmentType}
              {...register('employmentDetails.employmentType', {
                required: 'Du måste välja en anställningsform',
              })}
              MenuProps={{ disableScrollLock: true }}
            >
              {(() => {
                if (loadingEmploymentTypes) {
                  return <MenuItem disabled>Laddar anställningsformer...</MenuItem>;
                }
                if (employmentTypes.length === 0) {
                  return <MenuItem disabled>Inga anställningsformer tillgängliga</MenuItem>;
                }
                return employmentTypes.map((type) => (
                  <MenuItem key={type.id} value={type.id}>
                    {type.name}
                  </MenuItem>
                ));
              })()}
            </Select>
            {errors.employmentDetails?.employmentType && (
              <FormHelperText>
                {errors?.employmentDetails?.employmentType?.message as string}
              </FormHelperText>
            )}
          </FormControl>
        </Grid>

        {/* Tidsbegränsad anställningsform - visas endast om visstid valts */}
        {/* {isLimitedEmployment && (
          <Grid size={12}>
            <FormControl fullWidth error={!!errors.employmentDetails?.limitedEmploymentType} disabled={loadingTemporaryTypes}>
              <InputLabel>Tidsbegränsad anställningsform *</InputLabel>
              <Select
                label="Tidsbegränsad anställningsform *"
                defaultValue=""
                {...register('employmentDetails.limitedEmploymentType', {
                  required: isLimitedEmployment ? 'Du måste välja en tidsbegränsad anställningsform' : false
                })}
                MenuProps={{ disableScrollLock: true }}
              >
                {loadingTemporaryTypes ? (
                  <MenuItem disabled>Laddar alternativ...</MenuItem>
                ) : temporaryEmploymentTypes.length === 0 ? (
                  <MenuItem disabled>Inga alternativ tillgängliga</MenuItem>
                ) : (
                  temporaryEmploymentTypes.map((type) => (
                    <MenuItem key={type.id} value={type.id}>
                      {type.name}
                    </MenuItem>
                  ))
                )}
              </Select>
              {errors.employmentDetails?.limitedEmploymentType && (
                <FormHelperText>
                  {errors?.employmentDetails?.limitedEmploymentType?.message as string}
                </FormHelperText>
              )}
            </FormControl>
          </Grid>
        )} */}

        {/* Ersättare för - visas endast om vikariat valts (placeholder - kräver employee API) */}
        {isVikariat && (
          <Grid size={12}>
            <TextField
              fullWidth
              label="Ersättare för (namn)"
              {...register('employmentDetails.substituteFor')}
              helperText="Ange namnet på den person som ersätts"
            />
          </Grid>
        )}

        {/* Ferie-, uppehålls- eller semesterlön */}
        <Grid size={12}>
          <FormControl
            fullWidth
            error={Boolean(errors.employmentDetails?.holidayType)}
            disabled={loadingLeaveOptions}
          >
            <InputLabel>Ferie-, uppehålls- eller semesterlön *</InputLabel>
            <Select
              label="Ferie-, uppehålls- eller semesterlön *"
              value={watch('employmentDetails.holidayType') ?? ''}
              {...register('employmentDetails.holidayType', {
                required: 'Du måste välja ett alternativ',
              })}
              MenuProps={{ disableScrollLock: true }}
            >
              {(() => {
                if (loadingLeaveOptions) {
                  return <MenuItem disabled>Laddar alternativ...</MenuItem>;
                }
                if (leaveSalaryOptions.length === 0) {
                  return <MenuItem disabled>Inga alternativ tillgängliga</MenuItem>;
                }
                return leaveSalaryOptions.map((option) => (
                  <MenuItem key={option.id} value={option.id}>
                    {option.name}
                  </MenuItem>
                ));
              })()}
            </Select>
            {errors.employmentDetails?.holidayType && (
              <FormHelperText>
                {errors.employmentDetails.holidayType.message as string}
              </FormHelperText>
            )}
          </FormControl>
        </Grid>

        {/* Tillträdesdatum */}
        <Grid size={12}>
          <TextField
            fullWidth
            type="date"
            label="Tillträdesdatum *"
            InputLabelProps={{ shrink: true }}
            {...register('employmentDetails.startDate', {
              required: 'Tillträdesdatum är obligatoriskt',
            })}
            error={Boolean(errors.employmentDetails?.startDate)}
            helperText={errors.employmentDetails?.startDate?.message as string}
          />
        </Grid>

        {/* Anställningen gäller t.o.m - visas endast för visstidsanställningar */}
        {isLimitedEmployment && (
          <Grid size={12}>
            <TextField
              fullWidth
              type="date"
              label="Anställningen gäller t.o.m *"
              InputLabelProps={{ shrink: true }}
              {...register('employmentDetails.endDate', {
                required: isLimitedEmployment
                  ? 'Slutdatum är obligatoriskt för visstidsanställning'
                  : false,
              })}
              error={Boolean(errors.employmentDetails?.endDate)}
              helperText={errors.employmentDetails?.endDate?.message as string}
            />
          </Grid>
        )}

        {/* Tillämpligt kollektivavtal */}
        <Grid size={12}>
          <FormControl
            fullWidth
            error={Boolean(errors.employmentDetails?.collectiveAgreement)}
            disabled={loadingAgreements}
          >
            <InputLabel>Tillämpligt kollektivavtal *</InputLabel>
            <Select
              label="Tillämpligt kollektivavtal *"
              value={collectiveAgreement}
              {...register('employmentDetails.collectiveAgreement', {
                required: 'Du måste välja ett kollektivavtal',
              })}
              MenuProps={{ disableScrollLock: true }}
            >
              {(() => {
                if (loadingAgreements) {
                  return <MenuItem disabled>Laddar kollektivavtal...</MenuItem>;
                }
                if (collectiveAgreements.length === 0) {
                  return <MenuItem disabled>Inga kollektivavtal tillgängliga</MenuItem>;
                }
                return collectiveAgreements.map((agreement) => (
                  <MenuItem key={agreement.id} value={agreement.id}>
                    {agreement.name}
                  </MenuItem>
                ));
              })()}
            </Select>
            {errors.employmentDetails?.collectiveAgreement && (
              <FormHelperText>
                {errors?.employmentDetails?.collectiveAgreement?.message as string}
              </FormHelperText>
            )}
          </FormControl>
        </Grid>

        {/* Löneform */}
        <Grid size={12}>
          <FormControl
            fullWidth
            error={Boolean(errors.employmentDetails?.salaryType)}
            disabled={loadingSalaryTypes}
          >
            <InputLabel>Löneform *</InputLabel>
            <Select
              label="Löneform *"
              value={salaryType}
              {...register('employmentDetails.salaryType', {
                required: 'Du måste välja en löneform',
              })}
              MenuProps={{ disableScrollLock: true }}
            >
              {(() => {
                if (loadingSalaryTypes) {
                  return <MenuItem disabled>Laddar löneformer...</MenuItem>;
                }
                if (salaryTypes.length === 0) {
                  return <MenuItem disabled>Inga löneformer tillgängliga</MenuItem>;
                }
                return salaryTypes.map((type) => (
                  <MenuItem key={type.id} value={type.id}>
                    {type.name}
                  </MenuItem>
                ));
              })()}
            </Select>
            {errors.employmentDetails?.salaryType && (
              <FormHelperText>
                {errors?.employmentDetails?.salaryType?.message as string}
              </FormHelperText>
            )}
          </FormControl>
        </Grid>

        {/* Regelverk */}
        <Grid size={12}>
          <FormControl
            fullWidth
            error={Boolean(errors.employmentDetails?.regulations)}
            disabled={loadingRegulations}
          >
            <InputLabel>Regelverk *</InputLabel>
            <Select
              label="Regelverk *"
              value={regulationsValue}
              {...register('employmentDetails.regulations', {
                required: 'Du måste välja ett regelverk',
              })}
              MenuProps={{ disableScrollLock: true }}
            >
              {(() => {
                if (loadingRegulations) {
                  return <MenuItem disabled>Laddar regelverk...</MenuItem>;
                }
                if (regulations.length === 0) {
                  return <MenuItem disabled>Inga regelverk tillgängliga</MenuItem>;
                }
                return regulations.map((reg) => (
                  <MenuItem key={reg.id} value={reg.id}>
                    {reg.name}
                  </MenuItem>
                ));
              })()}
            </Select>
            {errors.employmentDetails?.regulations && (
              <FormHelperText>
                {errors.employmentDetails.regulations.message as string}
              </FormHelperText>
            )}
          </FormControl>
        </Grid>

        {/* Heltidsmått */}
        <Grid size={12}>
          <FormControl
            fullWidth
            error={Boolean(errors.employmentDetails?.fullTimeStandard)}
            disabled={loadingStandards}
          >
            <InputLabel>Heltidsmått *</InputLabel>
            <Select
              label="Heltidsmått *"
              value={fullTimeStandard}
              {...register('employmentDetails.fullTimeStandard', {
                required: 'Du måste välja ett heltidsmått',
              })}
              MenuProps={{ disableScrollLock: true }}
            >
              {(() => {
                if (loadingStandards) {
                  return <MenuItem disabled>Laddar heltidsmått...</MenuItem>;
                }
                if (fulltimeStandards.length === 0) {
                  return <MenuItem disabled>Inga heltidsmått tillgängliga</MenuItem>;
                }
                return fulltimeStandards.map((standard) => (
                  <MenuItem key={standard.id} value={standard.id}>
                    {standard.name}
                  </MenuItem>
                ));
              })()}
            </Select>
            {errors.employmentDetails?.fullTimeStandard && (
              <FormHelperText>
                {errors.employmentDetails.fullTimeStandard.message as string}
              </FormHelperText>
            )}
          </FormControl>
        </Grid>

        {/* Anledning till deltidsanställning */}
        {isPartTime && (
          <Grid size={12}>
            <FormControl
              component="fieldset"
              error={Boolean(errors.employmentDetails?.partTimeReason)}
            >
              <FormLabel component="legend">Ange anledning till deltidsanställning *</FormLabel>
              <RadioGroup>
                {PART_TIME_REASONS.map((reason) => (
                  <FormControlLabel
                    key={reason.value}
                    value={reason.value}
                    control={<Radio />}
                    label={reason.label}
                    {...register('employmentDetails.partTimeReason', {
                      required: isPartTime
                        ? 'Du måste ange anledning till deltidsanställning'
                        : false,
                    })}
                  />
                ))}
              </RadioGroup>
              {errors.employmentDetails?.partTimeReason && (
                <FormHelperText>
                  {errors.employmentDetails.partTimeReason.message as string}
                </FormHelperText>
              )}
            </FormControl>
          </Grid>
        )}
      </Grid>

      <WorkingHoursSection />
    </Paper>
  );
};

export default EmploymentDetailsSection;
