'use client';

import { useState, useEffect } from 'react';
import { useFormContext } from 'react-hook-form';
import { Person as PersonIcon, Search as SearchIcon, Info as InfoIcon } from '@mui/icons-material';
import {
  Box,
  Typography,
  TextField,
  FormControl,
  FormLabel,
  RadioGroup,
  FormHelperText,
  Button,
  Paper,
  Tooltip,
  IconButton,
  Alert,
  CircularProgress,
} from '@mui/material';
import FormControlLabel from '@mui/material/FormControlLabel';
import Grid from '@mui/material/Grid';
import Radio from '@mui/material/Radio';
import { parsePersonnummer, personnummerError } from '@/lib/personnummer';
import type { EmploymentForm } from '@/types/employment';
import RegisterExtractsSection from '../RegisterExtractsSection';

interface LookupNotice {
  severity: 'warning' | 'error' | 'success';
  text: string;
}

interface LookupResponse {
  error?: string;
  personalNumber?: string;
  found?: boolean;
  message?: string;
  person?: { firstName: string; lastName: string; address: string; postalCode: string; city: string } | null;
}

function noticeFor(data: LookupResponse): LookupNotice {
  return data.found
    ? { severity: 'success', text: 'Uppgifterna är hämtade från folkbokföringen' }
    : { severity: 'warning', text: data.message ?? 'Ingen träff i folkbokföringen' };
}

const EmployeeSection = () => {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<EmploymentForm>();
  // null medan inställningen läses: uppslag i folkbokföringen, annars fylls uppgifterna i för hand
  const [lookupEnabled, setLookupEnabled] = useState<boolean | null>(null);
  const [personalDataFetched, setPersonalDataFetched] = useState(false);
  const [looking, setLooking] = useState(false);
  const [lookupNotice, setLookupNotice] = useState<LookupNotice | null>(null);

  const personalNumber = watch('employee.personalNumber');
  const firstName = watch('employee.firstName');
  const lastName = watch('employee.lastName');
  const recruitmentPath = watch('employee.recruitmentPath') ?? 'Extern';

  useEffect(() => {
    void fetch('/api/person-lookup')
      .then((res) => (res.ok ? res.json() : { enabled: false }))
      .then((data: { enabled?: boolean }) => setLookupEnabled(Boolean(data.enabled)))
      .catch(() => setLookupEnabled(false));
  }, []);

  // Kontrollera om personuppgifter redan finns (användaren har varit här förut)
  useEffect(() => {
    if (firstName || lastName) {
      setPersonalDataFetched(true);
    }
  }, [firstName, lastName]);

  // Namn och adress från folkbokföringen (Skatteverket); varje uppslag loggas på servern
  const fetchPersonalData = async () => {
    setLookupNotice(null);
    const error = personnummerError(personalNumber);
    if (error) {
      setLookupNotice({ severity: 'warning', text: error });
      return;
    }
    setLooking(true);
    try {
      const res = await fetch('/api/person-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ personalNumber }),
      });
      const data = (await res.json()) as LookupResponse;
      if (!res.ok) {
        setLookupNotice({ severity: 'error', text: data.error ?? 'Uppslaget misslyckades' });
        return;
      }
      if (data.personalNumber) setValue('employee.personalNumber', data.personalNumber);
      if (data.person) {
        const opts = { shouldValidate: true, shouldDirty: true };
        setValue('employee.firstName', data.person.firstName, opts);
        setValue('employee.lastName', data.person.lastName, opts);
        setValue('employee.address', data.person.address, opts);
        setValue('employee.postalCode', data.person.postalCode, opts);
        setValue('employee.city', data.person.city, opts);
        setPersonalDataFetched(true);
      }
      setLookupNotice(noticeFor(data));
    } catch {
      setLookupNotice({ severity: 'error', text: 'Kunde inte nå tjänsten för uppslag' });
    } finally {
      setLooking(false);
    }
  };

  // Utan uppslag visas alla fält direkt
  const showPersonFields = lookupEnabled === false || personalDataFetched;

  return (
    <Paper
      elevation={2}
      sx={{
        p: 4,
        bgcolor: 'background.paper',
        borderLeft: '4px solid',
        borderColor: 'success.main',
      }}
    >
      <Box display="flex" alignItems="center" gap={2} mb={3}>
        <Box
          sx={{
            bgcolor: 'success.main',
            color: 'white',
            borderRadius: '12px',
            p: 1.5,
            display: 'flex',
          }}
        >
          <PersonIcon sx={{ fontSize: 32 }} />
        </Box>
        <Box sx={{ flex: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="h5" component="h2" sx={{ fontWeight: 600, color: 'success.main' }}>
              Arbetstagare
            </Typography>
            <Tooltip
              title={
                lookupEnabled
                  ? 'Personuppgifterna hämtas från folkbokföringen (Skatteverket) när du anger personnummer.'
                  : 'Fyll i personuppgifterna för hand. Uppslag i folkbokföringen kan aktiveras under Systeminställningar.'
              }
              arrow
            >
              <IconButton size="small" sx={{ color: 'success.main' }}>
                <InfoIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
          <Typography variant="body2" color="text.secondary">
            Fyll i arbetstagarens personuppgifter
          </Typography>
        </Box>
      </Box>

      {lookupEnabled !== null && (
        <Alert severity="info" sx={{ mb: 3 }}>
          {lookupEnabled
            ? 'Ange personnummer och klicka på "Hämta uppgifter" för att fylla i namn och adress från folkbokföringen.'
            : 'Fyll i arbetstagarens personnummer och personuppgifter.'}
        </Alert>
      )}

      <Grid container spacing={3}>
        {lookupNotice && (
          <Grid size={12}>
            <Alert severity={lookupNotice.severity} onClose={() => setLookupNotice(null)}>
              {lookupNotice.text}
            </Alert>
          </Grid>
        )}

        <Grid size={12}>
          <TextField
            fullWidth
            label="Personnummer *"
            placeholder="ÅÅÅÅMMDDXXXX"
            {...register('employee.personalNumber', {
              validate: (value) => personnummerError(value) ?? true,
              // Lagras som 12 siffror oavsett hur det skrivs
              setValueAs: (value: string) => parsePersonnummer(value) ?? value,
            })}
            error={Boolean(errors.employee?.personalNumber)}
            helperText={
              (errors.employee?.personalNumber?.message as string) ||
              '12 siffror, t.ex. 199001011234'
            }
            slotProps={{
              htmlInput: {
                'aria-label': 'Personnummer',
                'aria-describedby': 'personnummer-helper',
              },
            }}
          />
        </Grid>

        {lookupEnabled && (
          <Grid size={12}>
            <Button
              variant="contained"
              color="success"
              startIcon={looking ? <CircularProgress size={20} color="inherit" /> : <SearchIcon />}
              onClick={() => void fetchPersonalData()}
              disabled={!personalNumber || looking}
              sx={{ height: '56px', width: '100%' }}
              aria-label="Hämta personuppgifter från folkbokföringen"
            >
              Hämta uppgifter
            </Button>
          </Grid>
        )}

        {showPersonFields && (
          <>
            <Grid size={12}>
              <TextField
                fullWidth
                label="Förnamn *"
                {...register('employee.firstName', {
                  required: 'Förnamn är obligatoriskt',
                })}
                error={Boolean(errors.employee?.firstName)}
                helperText={errors.employee?.firstName?.message as string}
              />
            </Grid>

            <Grid size={12}>
              <TextField
                fullWidth
                label="Efternamn *"
                {...register('employee.lastName', {
                  required: 'Efternamn är obligatoriskt',
                })}
                error={Boolean(errors.employee?.lastName)}
                helperText={errors.employee?.lastName?.message as string}
              />
            </Grid>

            <Grid size={12}>
              <TextField
                fullWidth
                label="Adress *"
                {...register('employee.address', {
                  required: 'Adress är obligatoriskt',
                })}
                error={Boolean(errors.employee?.address)}
                helperText={errors.employee?.address?.message as string}
              />
            </Grid>

            <Grid size={12}>
              <TextField
                fullWidth
                label="Postnummer *"
                {...register('employee.postalCode', {
                  required: 'Postnummer är obligatoriskt',
                })}
                error={Boolean(errors.employee?.postalCode)}
                helperText={errors.employee?.postalCode?.message as string}
              />
            </Grid>

            <Grid size={12}>
              <TextField
                fullWidth
                label="Ort *"
                {...register('employee.city', {
                  required: 'Ort är obligatoriskt',
                })}
                error={Boolean(errors.employee?.city)}
                helperText={errors.employee?.city?.message as string}
              />
            </Grid>

            <Grid size={12}>
              <TextField
                fullWidth
                label="E-postadress *"
                type="email"
                {...register('employee.email', {
                  required: 'E-postadress är obligatoriskt',
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: 'Ogiltig e-postadress',
                  },
                })}
                error={Boolean(errors.employee?.email)}
                helperText={errors.employee?.email?.message as string}
              />
            </Grid>

            <Grid size={12}>
              <TextField
                fullWidth
                label="Telefonnummer *"
                {...register('employee.phone', {
                  required: 'Telefonnummer är obligatoriskt',
                })}
                error={Boolean(errors.employee?.phone)}
                helperText={errors.employee?.phone?.message as string}
              />
            </Grid>

            <Grid size={12}>
              <FormControl component="fieldset" error={Boolean(errors.employee?.recruitmentPath)}>
                <FormLabel component="legend">Rekryteringsväg *</FormLabel>
                <RadioGroup row value={recruitmentPath}>
                  <FormControlLabel
                    value="Intern"
                    control={<Radio />}
                    label="Intern"
                    {...register('employee.recruitmentPath', {
                      required: 'Du måste välja rekryteringsväg',
                    })}
                  />
                  <FormControlLabel
                    value="Extern"
                    control={<Radio />}
                    label="Extern"
                    {...register('employee.recruitmentPath', {
                      required: 'Du måste välja rekryteringsväg',
                    })}
                  />
                </RadioGroup>
                {errors.employee?.recruitmentPath && (
                  <FormHelperText>
                    {errors.employee.recruitmentPath.message as string}
                  </FormHelperText>
                )}
              </FormControl>
            </Grid>
          </>
        )}
      </Grid>

      <RegisterExtractsSection />
    </Paper>
  );
};

export default EmployeeSection;
