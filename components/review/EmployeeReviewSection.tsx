'use client';

import { Person as PersonIcon } from '@mui/icons-material';
import { Paper, Box, Typography, Divider } from '@mui/material';
import Grid from '@mui/material/Grid';
import { useRegisterExtractTypes } from '@/hooks/useReferenceData';
import { getRegisterExtractTypeName } from '@/lib/reference-data-helpers';
import { InfoRow } from './InfoRow';
import { SectionHeader } from './SectionHeader';

interface RegisterExtract {
  extractTypeCode?: string;
  issuedDate?: string;
  validUntil?: string;
  notes?: string;
}

interface EmployeeData {
  personalNumber?: string;
  firstName?: string;
  lastName?: string;
  address?: string;
  postalCode?: string;
  city?: string;
  email?: string;
  phone?: string;
  recruitmentPath?: string;
  registerExtracts?: RegisterExtract[];
}

interface EmployeeReviewSectionProps {
  employee?: EmployeeData;
  editPath?: string;
}

export function EmployeeReviewSection({ employee, editPath }: EmployeeReviewSectionProps) {
  const { data: registerExtractTypes } = useRegisterExtractTypes();

  const fullName = `${employee?.firstName ?? ''} ${employee?.lastName ?? ''}`.trim();
  const fullAddress = [employee?.address, employee?.postalCode, employee?.city]
    .filter(Boolean)
    .join(', ');

  return (
    <Paper elevation={1} sx={{ p: 3 }}>
      <SectionHeader
        icon={<PersonIcon />}
        title="Arbetstagare"
        step={2}
        color="success.main"
        editPath={editPath}
      />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <InfoRow label="Personnummer" value={employee?.personalNumber} />
          <InfoRow label="Namn" value={fullName || undefined} />
          <InfoRow label="E-post" value={employee?.email} />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <InfoRow label="Telefon" value={employee?.phone} />
          <InfoRow label="Adress" value={fullAddress || undefined} />
          <InfoRow label="Rekryteringsväg" value={employee?.recruitmentPath} />
        </Grid>

        {employee?.registerExtracts && employee.registerExtracts.length > 0 && (
          <Grid size={12}>
            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" color="primary" sx={{ mb: 2, fontWeight: 600 }}>
              Registerutdrag
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {employee.registerExtracts.map((extract, index) => (
                <Paper key={index} variant="outlined" sx={{ p: 2, bgcolor: 'action.hover' }}>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Typography variant="caption" color="text.secondary">
                        Typ
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {extract.extractTypeCode
                          ? getRegisterExtractTypeName(registerExtractTypes, extract.extractTypeCode)
                          : '-'}
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 3 }}>
                      <Typography variant="caption" color="text.secondary">
                        Utfärdat
                      </Typography>
                      <Typography variant="body2">{extract.issuedDate ?? '-'}</Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 3 }}>
                      <Typography variant="caption" color="text.secondary">
                        Giltigt t.o.m
                      </Typography>
                      <Typography variant="body2">{extract.validUntil ?? '-'}</Typography>
                    </Grid>
                    {extract.notes && (
                      <Grid size={12}>
                        <Typography variant="caption" color="text.secondary">
                          Anteckningar
                        </Typography>
                        <Typography variant="body2">{extract.notes}</Typography>
                      </Grid>
                    )}
                  </Grid>
                </Paper>
              ))}
            </Box>
          </Grid>
        )}
      </Grid>
    </Paper>
  );
}
