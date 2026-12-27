// components/case-detail/CaseDetailedTab.tsx
'use client';

import React from 'react';
import {
  Person as PersonIcon,
  Work as WorkIcon,
  AttachMoney as MoneyIcon,
  AccountBalance as AccountBalanceIcon,
  Description as DescriptionIcon,
  CalendarToday as CalendarIcon,
} from '@mui/icons-material';
import {
  Box,
  Paper,
  Typography,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import { formatDate as formatYmd, formatDateTime as formatYmdTime } from '@/lib/format-date';
import type { UiCase, SalarySection, RegisterExtract, SalarySupplement } from '@/types/case-detail';

interface TimelineEvent {
  date: string;
  action: string;
  user: string;
  isPending: boolean;
  status: 'draft' | 'pending' | 'awaiting_signature' | 'completed';
}

interface CaseDetailedTabProps {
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
    regulation: string;
    recruitmentChannel: string;
    leaveSalaryOption: string;
    workingHours: string;
    fullTimeStandard: string;
    secondaryOccupation: boolean;
    secondaryOccupationDescription: string;
    repeatedTemporaryEmployment: boolean;
    criminalRecordRequired: boolean;
    criminalRecordValidUntil: string;
    workingTimeCondition: string;
    overtimeExemption: boolean;
    partTimeApplication: boolean;
    adjustmentDueToSicknessBenefit: boolean;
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
  };
  registerExtracts: RegisterExtract[];
  salarySupplements: SalarySupplement[];
  timeline: TimelineEvent[];
}

export default function CaseDetailedTab({
  caseData,
  employee,
  employmentDetails,
  recruiter,
  salaryInfo,
  registerExtracts,
  salarySupplements,
  timeline,
}: CaseDetailedTabProps) {
  // Alla datum som ÅÅÅÅ-MM-DD (TT:MM)
  const formatDate = (value: string) => formatYmd(value, '—');
  const formatDateTime = (value: string) => formatYmdTime(value, '—');

  return (
    <Box sx={{ px: 3 }}>
      <Grid container spacing={3}>
        {/* Anställningsinformation - Fullständig */}
        <Grid size={12}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <WorkIcon color="primary" />
              Fullständig anställningsinformation
            </Typography>
            <Divider sx={{ mb: 3 }} />

            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Jobbtitel
                </Typography>
                <Typography variant="body1" sx={{ mb: 2, fontWeight: 500 }}>
                  {employmentDetails.jobTitle ?? '—'}
                </Typography>

                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Avdelning
                </Typography>
                <Typography variant="body1" sx={{ mb: 2 }}>
                  {employmentDetails.department ?? '—'}
                </Typography>

                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Anställningsform
                </Typography>
                <Typography variant="body1" sx={{ mb: 2 }}>
                  {employmentDetails.employmentType ?? '—'}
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
                  Arbetsplats
                </Typography>
                <Typography variant="body1" sx={{ mb: 2 }}>
                  {employmentDetails.workplace ?? '—'}
                </Typography>
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Startdatum
                </Typography>
                <Typography variant="body1" sx={{ mb: 2 }}>
                  {formatDate(employmentDetails.startDate)}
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

                {employmentDetails.collectiveAgreement && (
                  <>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Kollektivavtal
                    </Typography>
                    <Typography variant="body1" sx={{ mb: 2 }}>
                      {employmentDetails.collectiveAgreement}
                    </Typography>
                  </>
                )}
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* Övriga anställningsvillkor */}
        <Grid size={12}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <DescriptionIcon color="primary" />
              Övriga anställningsvillkor
            </Typography>
            <Divider sx={{ mb: 3 }} />

            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 6 }}>
                {employmentDetails.regulation && (
                  <>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Regelverk
                    </Typography>
                    <Typography variant="body1" sx={{ mb: 2 }}>
                      {employmentDetails.regulation}
                    </Typography>
                  </>
                )}

                {employmentDetails.recruitmentChannel && (
                  <>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Rekryteringsväg
                    </Typography>
                    <Typography variant="body1" sx={{ mb: 2 }}>
                      {employmentDetails.recruitmentChannel}
                    </Typography>
                  </>
                )}

                {employmentDetails.leaveSalaryOption && (
                  <>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Ferie-, uppehålls- eller semesterlön
                    </Typography>
                    <Typography variant="body1" sx={{ mb: 2 }}>
                      {employmentDetails.leaveSalaryOption}
                    </Typography>
                  </>
                )}

                {employmentDetails.workingHours && (
                  <>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Arbetstid (timmar)
                    </Typography>
                    <Typography variant="body1" sx={{ mb: 2 }}>
                      {employmentDetails.workingHours}
                    </Typography>
                  </>
                )}

                {employmentDetails.fullTimeStandard && (
                  <>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Heltidsstandard
                    </Typography>
                    <Typography variant="body1" sx={{ mb: 2 }}>
                      {employmentDetails.fullTimeStandard}
                    </Typography>
                  </>
                )}

                {employmentDetails.workingTimeCondition && (
                  <>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Arbetstidsvillkor
                    </Typography>
                    <Typography variant="body1" sx={{ mb: 2 }}>
                      {employmentDetails.workingTimeCondition}
                    </Typography>
                  </>
                )}
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Undantagen från rätt till kompensation för övertidsarbete
                </Typography>
                <Typography variant="body1" sx={{ mb: 2 }}>
                  {employmentDetails.overtimeExemption ? 'Ja' : 'Nej'}
                </Typography>

                {employmentDetails.employmentLevel < 100 && (
                  <>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Ansökan om deltidsanställning
                    </Typography>
                    <Typography variant="body1" sx={{ mb: 2 }}>
                      {employmentDetails.partTimeApplication ? 'Ja' : 'Nej'}
                    </Typography>

                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Omregelring på grund av sjukersättning
                    </Typography>
                    <Typography variant="body1" sx={{ mb: 2 }}>
                      {employmentDetails.adjustmentDueToSicknessBenefit ? 'Ja' : 'Nej'}
                    </Typography>
                  </>
                )}

                {employmentDetails.secondaryOccupation && (
                  <>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Bisyssla
                    </Typography>
                    <Typography variant="body1" sx={{ mb: 2 }}>
                      Ja
                    </Typography>
                    {employmentDetails.secondaryOccupationDescription && (
                      <>
                        <Typography variant="body2" color="text.secondary" gutterBottom>
                          Beskrivning av bisyssla
                        </Typography>
                        <Typography variant="body1" sx={{ mb: 2 }}>
                          {employmentDetails.secondaryOccupationDescription}
                        </Typography>
                      </>
                    )}
                  </>
                )}

                {employmentDetails.repeatedTemporaryEmployment && (
                  <>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Upprepade visstidsanställningar
                    </Typography>
                    <Typography variant="body1" sx={{ mb: 2 }}>
                      Ja
                    </Typography>
                  </>
                )}
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* Arbetstagare - Fullständig information */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <PersonIcon color="primary" />
              Arbetstagarinformation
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
              {employee.personalNumber ?? '—'}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              E-post
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {employee.email ?? '—'}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Telefon
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {employee.phone ?? '—'}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Adress
            </Typography>
            <Typography variant="body1">{employee.address ?? '—'}</Typography>
          </Paper>
        </Grid>

        {/* Rekryterare/Chef - Fullständig information */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper variant="outlined" sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <PersonIcon color="secondary" />
              Rekryterare/Chef
            </Typography>
            <Divider sx={{ mb: 2 }} />

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Namn
            </Typography>
            <Typography variant="body1" sx={{ mb: 2, fontWeight: 500 }}>
              {recruiter.name ?? '—'}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              E-post
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {recruiter.email ?? '—'}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Telefon
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {recruiter.phone ?? '—'}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Ansvarskod
            </Typography>
            <Typography variant="body1" sx={{ mb: 2 }}>
              {recruiter.responsibilityCode ?? '—'}
            </Typography>

            <Typography variant="body2" color="text.secondary" gutterBottom>
              Avdelning (från ansvarskod)
            </Typography>
            <Typography variant="body1">{recruiter.responsibilityDepartment || '—'}</Typography>
          </Paper>
        </Grid>

        {/* Löneinformation - Detaljerad */}
        <Grid size={12}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <MoneyIcon color="primary" />
              Löneinformation
            </Typography>
            <Divider sx={{ mb: 3 }} />

            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 4 }}>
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
              </Grid>

              <Grid size={{ xs: 12, md: 4 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Månadslön
                </Typography>
                <Typography variant="h5" sx={{ mb: 2, fontWeight: 600, color: 'primary.main' }}>
                  {Math.round(salaryInfo.monthlySalary ?? 0).toLocaleString('sv-SE')} kr
                </Typography>
              </Grid>

              <Grid size={{ xs: 12, md: 4 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Antal konteringsrader
                </Typography>
                <Typography variant="h5" sx={{ mb: 2, fontWeight: 600, color: 'secondary.main' }}>
                  {salaryInfo.accountingRowsCount ?? 0}
                </Typography>
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* Konteringsrader - Tabell */}
        <Grid size={12}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <AccountBalanceIcon color="primary" />
              Konteringsrader
            </Typography>
            <Divider sx={{ mb: 2 }} />

            {salaryInfo.accountingRowsCount > 0 ? (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>
                        <strong>Ansvarskod</strong>
                      </TableCell>
                      <TableCell>
                        <strong>Verksamhet</strong>
                      </TableCell>
                      <TableCell>
                        <strong>Aktivitet</strong>
                      </TableCell>
                      <TableCell>
                        <strong>Projekt</strong>
                      </TableCell>
                      <TableCell>
                        <strong>Objekt</strong>
                      </TableCell>
                      <TableCell align="right">
                        <strong>Andel (%)</strong>
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {salaryInfo.sections && salaryInfo.sections.length > 0 ? (
                      salaryInfo.sections.map((section: SalarySection, index: number) => (
                        <TableRow key={index}>
                          <TableCell>{section.responsibility_code ?? '—'}</TableCell>
                          <TableCell>{section.operation ?? '—'}</TableCell>
                          <TableCell>{section.activity ?? '—'}</TableCell>
                          <TableCell>{section.project ?? '—'}</TableCell>
                          <TableCell>{section.object ?? '—'}</TableCell>
                          <TableCell align="right">{section.percentage ?? 100}%</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell>{recruiter.responsibilityCode ?? '—'}</TableCell>
                        <TableCell colSpan={4}>Standard kontering</TableCell>
                        <TableCell align="right">100%</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Inga konteringsrader registrerade.
              </Typography>
            )}
          </Paper>
        </Grid>

        {/* Registerutdrag */}
        {registerExtracts && registerExtracts.length > 0 && (
          <Grid size={12}>
            <Paper variant="outlined" sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Registerutdrag
              </Typography>
              <Divider sx={{ mb: 2 }} />

              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>
                        <strong>Typ</strong>
                      </TableCell>
                      <TableCell>
                        <strong>Utfärdandedatum</strong>
                      </TableCell>
                      <TableCell>
                        <strong>Giltigt t.o.m.</strong>
                      </TableCell>
                      <TableCell>
                        <strong>Anteckningar</strong>
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {registerExtracts.map((extract: RegisterExtract, index: number) => (
                      <TableRow key={index}>
                        <TableCell>{extract.type_name ?? '—'}</TableCell>
                        <TableCell>{formatDate(extract.issued_date)}</TableCell>
                        <TableCell>
                          {extract.valid_until ? formatDate(extract.valid_until) : '—'}
                        </TableCell>
                        <TableCell>{extract.notes ?? '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          </Grid>
        )}

        {/* Lönetillägg */}
        {salarySupplements && salarySupplements.length > 0 && (
          <Grid size={12}>
            <Paper variant="outlined" sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Lönetillägg
              </Typography>
              <Divider sx={{ mb: 2 }} />

              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>
                        <strong>Typ</strong>
                      </TableCell>
                      <TableCell align="right">
                        <strong>Belopp</strong>
                      </TableCell>
                      <TableCell>
                        <strong>Giltigt från</strong>
                      </TableCell>
                      <TableCell>
                        <strong>Giltigt t.o.m.</strong>
                      </TableCell>
                      <TableCell>
                        <strong>Anteckningar</strong>
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {salarySupplements.map((supplement: SalarySupplement, index: number) => (
                      <TableRow key={index}>
                        <TableCell>{supplement.supplement_name ?? '—'}</TableCell>
                        <TableCell align="right">
                          {supplement.amount
                            ? `${supplement.amount.toLocaleString('sv-SE')} kr`
                            : '—'}
                        </TableCell>
                        <TableCell>{formatDate(supplement.valid_from)}</TableCell>
                        <TableCell>
                          {supplement.valid_until ? formatDate(supplement.valid_until) : '—'}
                        </TableCell>
                        <TableCell>{supplement.notes ?? '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          </Grid>
        )}

        {/* Metadata - Ärende information */}
        <Grid size={12}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <DescriptionIcon color="primary" />
              Ärendemetadata
            </Typography>
            <Divider sx={{ mb: 3 }} />

            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 4 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Ärende-ID
                </Typography>
                <Typography variant="body1" sx={{ mb: 2, fontFamily: 'monospace' }}>
                  {caseData.id}
                </Typography>
              </Grid>

              <Grid size={{ xs: 12, md: 4 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Status
                </Typography>
                <Box sx={{ mb: 2 }}>
                  <Chip
                    label={(() => {
                      if (caseData.status === 'pending') return 'Pågående';
                      if (caseData.status === 'approved') return 'Godkänd';
                      if (caseData.status === 'completed') return 'Avslutad';
                      if (caseData.status === 'rejected') return 'Avvisad';
                      return 'Utkast';
                    })()}
                    color={(() => {
                      if (caseData.status === 'approved' || caseData.status === 'completed') return 'success';
                      if (caseData.status === 'rejected') return 'error';
                      if (caseData.status === 'pending') return 'warning';
                      return 'default';
                    })()}
                    size="small"
                  />
                </Box>
              </Grid>

              <Grid size={{ xs: 12, md: 4 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Skapad
                </Typography>
                <Typography variant="body1" sx={{ mb: 2 }}>
                  {formatDateTime(caseData.createdAt)}
                </Typography>
              </Grid>

              <Grid size={{ xs: 12, md: 4 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Senast uppdaterad
                </Typography>
                <Typography variant="body1">{formatDateTime(caseData.updatedAt)}</Typography>
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* Tidslinje - Komplett historik */}
        <Grid size={12}>
          <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <CalendarIcon color="primary" />
              Fullständig ärendehistorik
            </Typography>
            <Divider sx={{ mb: 2 }} />

            {timeline.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Ingen historik att visa.
              </Typography>
            ) : (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>
                        <strong>Datum & Tid</strong>
                      </TableCell>
                      <TableCell>
                        <strong>Händelse</strong>
                      </TableCell>
                      <TableCell>
                        <strong>Användare</strong>
                      </TableCell>
                      <TableCell>
                        <strong>Status</strong>
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {timeline.map((event, index) => {
                      let statusLabel = 'Klar';
                      let statusColor: 'success' | 'warning' | 'info' = 'success';

                      if (event.status === 'pending') {
                        statusLabel = 'Pågående';
                        statusColor = 'warning';
                      } else if (event.status === 'awaiting_signature') {
                        statusLabel = 'Väntar på signatur';
                        statusColor = 'info';
                      } else if (event.status === 'completed') {
                        statusLabel = 'Klar';
                        statusColor = 'success';
                      }

                      return (
                        <TableRow key={index}>
                          <TableCell>{formatDateTime(event.date)}</TableCell>
                          <TableCell>{event.action}</TableCell>
                          <TableCell>{event.user}</TableCell>
                          <TableCell>
                            <Chip label={statusLabel} color={statusColor} size="small" />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
