// components/case-detail/CaseOverviewTab.tsx
'use client';

import React from 'react';
import {
  Person as PersonIcon,
  Work as WorkIcon,
  AttachMoney as MoneyIcon,
} from '@mui/icons-material';
import { Box, Paper, Typography, Divider, List, ListItem, ListItemText } from '@mui/material';
import Grid from '@mui/material/Grid';
import { formatDate, formatDateTime } from '@/lib/format-date';
import type { UiCase, SalarySection, RegisterExtract, SalarySupplement } from '@/types/case-detail';

interface TimelineEvent {
  date: string;
  action: string;
  user: string;
  isPending: boolean;
  status: 'draft' | 'pending' | 'awaiting_signature' | 'completed';
}

interface CaseOverviewTabProps {
  caseData: UiCase;
  employee: {
    firstName: string;
    lastName: string;
    personalNumber: string;
    email: string;
    phone: string;
    address: string;
  };
  employmentDetails: {
    jobTitle: string;
    department: string;
    employmentType: string;
    employmentSubtype: string;
    startDate: string;
    endDate: string;
    employmentLevel: number;
    workplace: string;
    collectiveAgreement: string;
  };
  recruiter: {
    name: string;
    email: string;
    phone: string;
    responsibilityCode: string;
    responsibilityDepartment: string;
  };
  salaryInfo: {
    salaryType: string;
    monthlySalary: number;
    accountingRowsCount: number;
    sections: SalarySection[];
    hourlySalary: number;
  };
  registerExtracts: RegisterExtract[];
  salarySupplements: SalarySupplement[];
  timeline: TimelineEvent[];
  onEditSection: (step: number) => void;
}

export default function CaseOverviewTab({
  caseData: _caseData, // not used now, but kept to avoid changing call sites
  employee,
  employmentDetails,
  recruiter,
  salaryInfo,
  registerExtracts,
  salarySupplements,
  timeline,
}: CaseOverviewTabProps) {
  return (
    <Box sx={{ px: 3 }}>
      <Grid container spacing={3}>
        {/* Arbetstagare översikt */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <PersonIcon color="primary" />
              Arbetstagare
            </Typography>
            <Divider sx={{ mb: 2 }} />

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Namn
            </Typography>
            <Typography variant="body1" sx={{ mb: 2, fontWeight: 500 }}>
              {employee.firstName} {employee.lastName}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Personnummer
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {employee.personalNumber}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              E-post
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {employee.email || '—'}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Telefon
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {employee.phone || '—'}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Adress
            </Typography>
            <Typography variant="body1">{employee.address || '—'}</Typography>
          </Paper>
        </Grid>

        {/* Anställning översikt */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <WorkIcon color="primary" />
              Anställning
            </Typography>
            <Divider sx={{ mb: 2 }} />

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Titel
            </Typography>
            <Typography variant="body1" sx={{ mb: 2, fontWeight: 500 }}>
              {employmentDetails.jobTitle || '—'}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Avdelning
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {employmentDetails.department || '—'}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Anställningsform
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {employmentDetails.employmentType || '—'}
            </Typography>

            {employmentDetails.employmentSubtype && (
              <>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Visstidstyp
                </Typography>
                <Typography variant="body1" sx={{ mb: 2 }}>
                  {employmentDetails.employmentSubtype}
                </Typography>
              </>
            )}

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Startdatum
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {employmentDetails.startDate ? formatDate(employmentDetails.startDate) : '—'}
            </Typography>

            {employmentDetails.endDate && (
              <>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Slutdatum
                </Typography>
                <Typography variant="body1" sx={{ mb: 2 }}>
                  {formatDate(employmentDetails.endDate)}
                </Typography>
              </>
            )}

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Sysselsättningsgrad
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {employmentDetails.employmentLevel}%
            </Typography>

            {employmentDetails.workplace && (
              <>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Arbetsplats
                </Typography>
                <Typography variant="body1" sx={{ mb: 2 }}>
                  {employmentDetails.workplace}
                </Typography>
              </>
            )}

            {employmentDetails.collectiveAgreement && (
              <>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Kollektivavtal
                </Typography>
                <Typography variant="body1">{employmentDetails.collectiveAgreement}</Typography>
              </>
            )}
          </Paper>
        </Grid>

        {/* Rekryterare */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Rekryterare
            </Typography>
            <Divider sx={{ mb: 2 }} />

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Namn
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {recruiter.name || '—'}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              E-post
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {recruiter.email || '—'}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Telefon
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {recruiter.phone || '—'}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Ansvarskod
            </Typography>
            <Typography variant="body1">{recruiter.responsibilityCode || '—'}</Typography>
          </Paper>
        </Grid>

        {/* Lön översikt */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <MoneyIcon color="primary" />
              Lön
            </Typography>
            <Divider sx={{ mb: 2 }} />

            {salaryInfo.salaryType && (
              <>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Löneform
                </Typography>
                <Typography variant="body1" sx={{ mb: 2 }}>
                  {salaryInfo.salaryType}
                </Typography>
              </>
            )}

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Månadslön
            </Typography>
            <Typography variant="h5" sx={{ mb: 2, fontWeight: 600, color: 'primary.main' }}>
              {Math.round(salaryInfo.monthlySalary ?? 0).toLocaleString('sv-SE')} kr
            </Typography>

            {salaryInfo.hourlySalary !== 0 && (
              <>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Timlön
                </Typography>
                <Typography variant="h5" sx={{ mb: 2, fontWeight: 600, color: 'primary.main' }}>
                  {Math.round(salaryInfo.hourlySalary).toLocaleString('sv-SE')} kr
                </Typography>
              </>
            )}

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Antal konteringsrader
            </Typography>
            <Typography variant="body1">{salaryInfo.accountingRowsCount ?? 0}</Typography>
          </Paper>
        </Grid>

        {/* Registerutdrag */}
        {registerExtracts && registerExtracts.length > 0 && (
          <Grid size={{ xs: 12, md: 6 }}>
            <Paper variant="outlined" sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Registerutdrag
              </Typography>
              <Divider sx={{ mb: 2 }} />

              {registerExtracts.map((extract: RegisterExtract, index: number) => (
                <Box key={index} sx={{ mb: index < registerExtracts.length - 1 ? 2 : 0 }}>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    {extract.type_name}
                  </Typography>
                  <Typography variant="body1" sx={{ mb: 1 }}>
                    Utfärdat: {formatDate(extract.issued_date)}
                  </Typography>
                  {extract.valid_until && (
                    <Typography variant="body2" color="text.secondary">
                      Giltigt t.o.m: {formatDate(extract.valid_until)}
                    </Typography>
                  )}
                  {extract.notes && (
                    <Typography variant="body2" color="text.secondary">
                      Anteckning: {extract.notes}
                    </Typography>
                  )}
                  {index < registerExtracts.length - 1 && <Divider sx={{ mt: 2 }} />}
                </Box>
              ))}
            </Paper>
          </Grid>
        )}

        {/* Lönetillägg */}
        {salarySupplements && salarySupplements.length > 0 && (
          <Grid size={{ xs: 12, md: 6 }}>
            <Paper variant="outlined" sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Lönetillägg
              </Typography>
              <Divider sx={{ mb: 2 }} />

              {salarySupplements.map((supplement: SalarySupplement, index: number) => (
                <Box key={index} sx={{ mb: index < salarySupplements.length - 1 ? 2 : 0 }}>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    {supplement.supplement_name}
                  </Typography>
                  <Typography variant="body1" sx={{ mb: 1, fontWeight: 500 }}>
                    {supplement.amount.toLocaleString('sv-SE')} kr
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Giltigt från: {formatDate(supplement.valid_from)}
                    {supplement.valid_until && ` t.o.m ${formatDate(supplement.valid_until)}`}
                  </Typography>
                  {supplement.notes && (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      Anteckning: {supplement.notes}
                    </Typography>
                  )}
                  {index < salarySupplements.length - 1 && <Divider sx={{ mt: 2 }} />}
                </Box>
              ))}
            </Paper>
          </Grid>
        )}

        {/* Tidslinje */}
        <Grid size={12}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 3 }}>
              Ärendehistorik
            </Typography>

            {timeline.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Ingen historik att visa.
              </Typography>
            ) : (
              <List>
                {timeline.map((event, index) => {
                  let borderColor = 'primary.main';
                  if (event.status === 'pending') {
                    borderColor = 'warning.main';
                  } else if (event.status === 'awaiting_signature') {
                    borderColor = 'info.main';
                  } else if (event.status === 'completed') {
                    borderColor = 'success.main';
                  }

                  return (
                    <ListItem
                      key={index}
                      sx={{
                        borderLeft: '3px solid',
                        borderColor,
                        mb: 2,
                        bgcolor: 'action.hover',
                        borderRadius: 1,
                      }}
                    >
                      <ListItemText
                        primary={
                          <Box
                            sx={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              mb: 0.5,
                            }}
                          >
                            <Typography variant="body1" sx={{ fontWeight: 500 }}>
                              {event.action}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {formatDateTime(event.date)}
                            </Typography>
                          </Box>
                        }
                        secondary={
                          <Typography variant="body2" color="text.secondary">
                            Av: {event.user}
                          </Typography>
                        }
                      />
                    </ListItem>
                  );
                })}
              </List>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
