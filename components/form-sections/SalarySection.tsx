'use client';

import { useEffect } from 'react';
import { useFormContext, useFieldArray } from 'react-hook-form';
import { FaTrash, FaPlusCircle } from 'react-icons/fa';
import { AttachMoney as MoneyIcon } from '@mui/icons-material';
import { Box, Typography, TextField, IconButton, Tooltip, Alert, Paper } from '@mui/material';
import Grid from '@mui/material/Grid';
import SalarySupplementsSection from '@/components/SalarySupplementsSection';
import { useResponsibilityCodes } from '@/hooks/useReferenceData';
import styles from './SalarySection.module.css';

const SalarySection = () => {
  const {
    register,
    watch,
    setValue,
    clearErrors,
    setError,
    trigger,
    formState: { errors },
  } = useFormContext();

  const { fields, append, remove } = useFieldArray({
    name: 'salaryInfo.sections',
  });

  const monthlySalary = watch('salaryInfo.monthlySalary');
  const salaryType = watch('employmentDetails.salaryType');
  const sections = watch('salaryInfo.sections');
  const recruiterCode = watch('recruiter.responsibilityCode');
  const { data: responsibilityCodes } = useResponsibilityCodes();

  // Sätt initial ansvarskod från rekryterare
  const hasSections = sections?.length > 0;
  useEffect(() => {
    if (recruiterCode && hasSections) {
      setValue('salaryInfo.sections.0.responsibilityCode', recruiterCode);
    }
  }, [recruiterCode, hasSections, setValue]);

  // Beräkna timlön automatiskt för tidsbegränsade anställningar
  useEffect(() => {
    if (monthlySalary && salaryType === 2) {
      const hourlyWage = (monthlySalary / 165).toFixed(2);
      setValue('salaryInfo.hourlyWage', parseFloat(hourlyWage));
    }
  }, [monthlySalary, salaryType, setValue]);

  const addRow = () => {
    const currentSections = watch('salaryInfo.sections');
    const defaultPercentage = currentSections.length > 0 ? 100 / (currentSections.length + 1) : 100;

    // Uppdatera första radens procent
    setValue('salaryInfo.sections.0.percentage', defaultPercentage);

    const newSection = {
      percentage: defaultPercentage,
      responsibilityCode: '',
      operation: '',
      activity: '',
      project: '',
      object: '',
    };

    append(newSection);
    void trigger('salaryInfo.sections');
  };

  const removeRow = (index: number) => {
    const currentSections = watch('salaryInfo.sections');
    if (currentSections.length > 1) {
      const defaultPercentage =
        currentSections.length > 1
          ? watch('salaryInfo.sections.0.percentage') * currentSections.length
          : 100;

      if (currentSections.length === 2) {
        setValue('salaryInfo.sections.0.percentage', defaultPercentage);
      }

      remove(index);
      void trigger('salaryInfo.sections');
    }
  };

  const editRow = (e: React.ChangeEvent<HTMLInputElement>, index: number, key: string) => {
    if (key === 'percentage') {
      setValue(`salaryInfo.sections.${index}.${key}`, Number(e.target.value));
    } else {
      setValue(`salaryInfo.sections.${index}.${key}`, e.target.value);
    }
  };

  const validateSectionPercentage = (): boolean => {
    const currentSections = watch('salaryInfo.sections');
    let percentage = 0;
    for (const section of currentSections) {
      percentage += Number(section.percentage) ?? 0;
    }

    if (percentage === 100) {
      for (let i = 0; i < currentSections.length; i++) {
        clearErrors(`salaryInfo.sections.${i}.percentage`);
      }
    } else {
      for (let i = 0; i < currentSections.length; i++) {
        setError(`salaryInfo.sections.${i}.percentage`, {
          message: 'Summan måste vara 100%',
        });
      }
    }
    return percentage === 100;
  };

  const countSectionPercentage = (): number => {
    const currentSections = watch('salaryInfo.sections');
    let percentage = 0;
    for (const section of currentSections) {
      percentage += Number(section.percentage) ?? 0;
    }
    return percentage;
  };

  const getMissingFields = () => {
    const missing: string[] = [];
    const currentSections = watch('salaryInfo.sections');
    for (const section of currentSections) {
      if (section.percentage === 0 && !missing.includes('procent')) {
        missing.push('procent');
      }
      if (section.responsibilityCode === '' && !missing.includes('ansvarskod')) {
        missing.push('ansvarskod');
      }
      if (section.operation === '' && !missing.includes('verksamhet')) {
        missing.push('verksamhet');
      }
      if (section.activity === '' && !missing.includes('aktivitet')) {
        missing.push('aktivitet');
      }
    }
    return missing;
  };

  const salaryInfoErrors = errors.salaryInfo as { sections?: { percentage?: { message?: string }, responsibilityCode?: { message?: string }, operation?: { message?: string }, activity?: { message?: string } }[], monthlySalary?: { message?: string } } | undefined;
  const hasErrors = salaryInfoErrors?.sections;
  const percentageError = salaryInfoErrors?.sections?.[0]?.percentage;

  return (
    <Paper
      elevation={2}
      sx={{ p: 4, bgcolor: 'background.paper', borderLeft: '4px solid', borderColor: 'info.main' }}
    >
      <Box display="flex" alignItems="center" gap={2} mb={3}>
        <Box
          sx={{
            bgcolor: 'info.main',
            color: 'white',
            borderRadius: '12px',
            p: 1.5,
            display: 'flex',
          }}
        >
          <MoneyIcon sx={{ fontSize: 32 }} />
        </Box>
        <Box>
          <Typography variant="h5" component="h2" sx={{ fontWeight: 600, color: 'info.main' }}>
            Löneuppgifter
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Ange lön och konteringsuppgifter
          </Typography>
        </Box>
      </Box>

      <Grid container spacing={3}>
        <Grid size={12}>
          <TextField
            fullWidth
            label="Månadslön (SEK) *"
            inputProps={{ min: 0, step: 100 }}
            {...register('salaryInfo.monthlySalary', {
              required: 'Månadslön är obligatoriskt',
              min: { value: 0, message: 'Månadslön måste vara minst 0' },
            })}
            error={Boolean(salaryInfoErrors?.monthlySalary)}
            helperText={salaryInfoErrors?.monthlySalary?.message as string}
          />
        </Grid>

        {salaryType === 2 && monthlySalary && (
          <Grid size={12}>
            <TextField
              fullWidth
              label="Timlön (SEK)"
              value={watch('salaryInfo.hourlyWage') ?? 0}
              InputProps={{
                readOnly: true,
              }}
              helperText="Beräknas automatiskt (månadslön / 165)"
            />
          </Grid>
        )}

        <Box sx={{ mt: 4 }}>
          <SalarySupplementsSection />
        </Box>

        <Grid size={12}>
          <Typography variant="h6" gutterBottom sx={{ mt: 2, mb: 2 }}>
            Anställningens kontering
          </Typography>

          <div className={styles.tableContainer}>
            <div className={styles.gridHeader}>
              <div className={styles.gridCell}>
                <strong>Anställning i % *</strong>
              </div>
              <div className={styles.gridCell}>
                <strong>Ansvarskod *</strong>
              </div>
              <div className={styles.gridCell}>
                <strong>Verksamhet *</strong>
              </div>
              <div className={styles.gridCell}>
                <strong>Aktivitet *</strong>
              </div>
              <div className={styles.gridCell}>
                <strong>Objekt</strong>
              </div>
              <div className={styles.gridCell}>
                <strong>Projekt</strong>
              </div>
              <div className={styles.gridCell} />
            </div>

            {fields.map((field, index) => (
              <div key={field.id} className={styles.gridRow}>
                <div className={styles.gridCell}>
                  <input
                    type="number"
                    className={
                      salaryInfoErrors?.sections?.[index]?.percentage
                        ? `${styles.input} ${styles.error} no-spin`
                        : `${styles.input} no-spin`
                    }
                    defaultValue={100}
                    {...register(`salaryInfo.sections.${index}.percentage`, {
                      onChange: (e) => editRow(e, index, 'percentage'),
                      required: true,
                      validate: validateSectionPercentage,
                      min: {
                        value: 1,
                        message: 'Procenten måste vara mellan 1-100',
                      },
                      max: {
                        value: 100,
                        message: 'Procenten måste vara mellan 1-100',
                      },
                    })}
                  />
                </div>
                <div className={styles.gridCell}>
                  <input
                    type="text"
                    className={
                      salaryInfoErrors?.sections?.[index]?.responsibilityCode
                        ? `${styles.input} ${styles.error}`
                        : styles.input
                    }
                    disabled={index === 0}
                    {...register(`salaryInfo.sections.${index}.responsibilityCode`, {
                      required: 'Ansvarskod är obligatoriskt',
                      onChange: (e) => editRow(e, index, 'responsibilityCode'),
                    })}
                  />
                </div>
                <div className={styles.gridCell}>
                  <input
                    type="text"
                    className={
                      salaryInfoErrors?.sections?.[index]?.operation
                        ? `${styles.input} ${styles.error}`
                        : styles.input
                    }
                    {...register(`salaryInfo.sections.${index}.operation`, {
                      required: 'Verksamhet är obligatoriskt',
                      onChange: (e) => editRow(e, index, 'operation'),
                    })}
                  />
                </div>
                <div className={styles.gridCell}>
                  <input
                    type="text"
                    className={
                      salaryInfoErrors?.sections?.[index]?.activity
                        ? `${styles.input} ${styles.error}`
                        : styles.input
                    }
                    {...register(`salaryInfo.sections.${index}.activity`, {
                      required: 'Aktivitet är obligatoriskt',
                      onChange: (e) => editRow(e, index, 'activity'),
                    })}
                  />
                </div>
                <div className={styles.gridCell}>
                  <input
                    type="text"
                    className={styles.input}
                    {...register(`salaryInfo.sections.${index}.object`, {
                      onChange: (e) => editRow(e, index, 'object'),
                    })}
                  />
                </div>
                <div className={styles.gridCell}>
                  <input
                    type="text"
                    className={styles.input}
                    {...register(`salaryInfo.sections.${index}.project`, {
                      onChange: (e) => editRow(e, index, 'project'),
                    })}
                  />
                </div>
                <div className={styles.gridCell}>
                  {fields.length > 1 && (
                    <IconButton onClick={() => removeRow(index)} size="small" color="error">
                      <FaTrash />
                    </IconButton>
                  )}
                </div>
              </div>
            ))}

            <Box sx={{ mt: 2 }}>
              <Tooltip title="Lägg till ny rad" arrow>
                <IconButton onClick={addRow} color="primary">
                  <FaPlusCircle size={24} />
                </IconButton>
              </Tooltip>
            </Box>
          </div>

          {hasErrors && (
            <Alert severity="error" sx={{ mt: 2 }}>
              Du måste fylla i {getMissingFields().join(', ')}.
            </Alert>
          )}

          {percentageError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              <strong>Anställningens kontering får inte vara mer eller mindre än 100%.</strong>
              <br />
              Nuvarande: {countSectionPercentage()}%
            </Alert>
          )}
        </Grid>
      </Grid>
    </Paper>
  );
};

export default SalarySection;
