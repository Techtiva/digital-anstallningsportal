'use client';

import { Work as WorkIcon } from '@mui/icons-material';
import { Paper, Box, Typography, Divider } from '@mui/material';
import Grid from '@mui/material/Grid';
import {
  usePositions,
  useEmploymentTypes,
  useTemporaryEmploymentTypes,
  useCollectiveAgreements,
  useSalaryTypes,
  useRegulations,
  useFulltimeStandards,
  useLeaveSalaryOptions,
  useWorkTimeTypes,
  useSalarySupplementNotes,
} from '@/hooks/useReferenceData';
import {
  getPositionName,
  getEmploymentTypeName,
  getTemporaryTypeName,
  getCollectiveAgreementName,
  getSalaryTypeName,
  getRegulationName,
  getFulltimeStandardName,
  getLeaveSalaryOptionName,
  getWorkTimeTypeName,
  getSalarySupplementNoteName,
} from '@/lib/reference-data-helpers';
import { InfoRow } from './InfoRow';
import { SectionHeader } from './SectionHeader';

interface SalarySupplement {
  supplementNoteCode?: string;
  amount?: number;
  validFrom?: string;
  validUntil?: string;
  notes?: string;
}

interface EmploymentDetailsData {
  jobTitle?: string;
  employmentType?: string;
  limitedEmploymentType?: string;
  substituteFor?: string;
  startDate?: string;
  endDate?: string;
  collectiveAgreement?: string;
  regulations?: string;
  salaryType?: string;
  holidayType?: string;
  fullTimeStandard?: string;
  requiresCriminalRecord?: boolean | string;
  criminalRecordValidUntil?: string;
  employmentPercentage?: number;
  employmentLevel?: number;
  workTimeTypeCode?: string;
  partTimeApplication?: boolean;
  adjustmentDueToSicknessBenefit?: boolean;
  exemptFromOvertimeCompensation?: boolean;
  salarySupplements?: SalarySupplement[];
}

interface EmploymentDetailsReviewSectionProps {
  employmentDetails?: EmploymentDetailsData;
  editPath?: string;
}

export function EmploymentDetailsReviewSection({
  employmentDetails,
  editPath,
}: EmploymentDetailsReviewSectionProps) {
  const { data: positions } = usePositions();
  const { data: employmentTypes } = useEmploymentTypes();
  const { data: temporaryTypes } = useTemporaryEmploymentTypes();
  const { data: collectiveAgreements } = useCollectiveAgreements();
  const { data: salaryTypes } = useSalaryTypes();
  const { data: regulations } = useRegulations();
  const { data: fulltimeStandards } = useFulltimeStandards();
  const { data: leaveSalaryOptions } = useLeaveSalaryOptions();
  const { data: workTimeTypes } = useWorkTimeTypes();
  const { data: salarySupplementNotes } = useSalarySupplementNotes();

  const employmentPercentage = employmentDetails?.employmentPercentage ?? 100;
  const isPartTime = employmentPercentage < 100;

  return (
    <Paper elevation={1} sx={{ p: 3 }}>
      <SectionHeader
        icon={<WorkIcon />}
        title="Anställningsuppgifter"
        step={3}
        color="warning.main"
        editPath={editPath}
      />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Typography variant="subtitle2" color="primary" sx={{ mb: 2, fontWeight: 600 }}>
            Grundläggande uppgifter
          </Typography>
          <InfoRow
            label="Anställningstitel"
            value={
              employmentDetails?.jobTitle
                ? getPositionName(positions, employmentDetails.jobTitle)
                : '-'
            }
          />
          <InfoRow
            label="Anställningsform"
            value={
              employmentDetails?.employmentType
                ? getEmploymentTypeName(employmentTypes, employmentDetails.employmentType)
                : '-'
            }
          />
          <InfoRow
            label="Tidsbegränsad form"
            value={
              employmentDetails?.limitedEmploymentType
                ? getTemporaryTypeName(temporaryTypes, employmentDetails.limitedEmploymentType)
                : undefined
            }
            show={Boolean(employmentDetails?.limitedEmploymentType)}
          />
          <InfoRow
            label="Ersättare för"
            value={employmentDetails?.substituteFor}
            show={Boolean(employmentDetails?.substituteFor)}
          />
          <InfoRow label="Tillträdesdatum" value={employmentDetails?.startDate} />
          <InfoRow
            label="Anställningen gäller t.o.m"
            value={employmentDetails?.endDate}
            show={Boolean(employmentDetails?.endDate)}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Typography variant="subtitle2" color="primary" sx={{ mb: 2, fontWeight: 600 }}>
            Villkor och regelverk
          </Typography>
          <InfoRow
            label="Tillämpligt kollektivavtal"
            value={
              employmentDetails?.collectiveAgreement
                ? getCollectiveAgreementName(collectiveAgreements, employmentDetails.collectiveAgreement)
                : undefined
            }
            show={Boolean(employmentDetails?.collectiveAgreement)}
          />
          <InfoRow
            label="Regelverk"
            value={
              employmentDetails?.regulations
                ? getRegulationName(regulations, employmentDetails.regulations)
                : undefined
            }
            show={Boolean(employmentDetails?.regulations)}
          />
          <InfoRow
            label="Löneform"
            value={
              employmentDetails?.salaryType
                ? getSalaryTypeName(salaryTypes, employmentDetails.salaryType)
                : undefined
            }
            show={Boolean(employmentDetails?.salaryType)}
          />
          <InfoRow
            label="Ferie-/semesterlön"
            value={
              employmentDetails?.holidayType
                ? getLeaveSalaryOptionName(leaveSalaryOptions, employmentDetails.holidayType)
                : undefined
            }
            show={Boolean(employmentDetails?.holidayType)}
          />
          <InfoRow
            label="Belastningsregister krävs"
            value={employmentDetails?.requiresCriminalRecord ? 'Ja' : 'Nej'}
          />
          <InfoRow
            label="Belastningsregister giltigt t.o.m"
            value={employmentDetails?.criminalRecordValidUntil}
            show={
              Boolean(employmentDetails?.requiresCriminalRecord) &&
              Boolean(employmentDetails?.criminalRecordValidUntil)
            }
          />
        </Grid>

        <Grid size={12}>
          <Divider sx={{ my: 2 }} />
          <Typography variant="subtitle2" color="primary" sx={{ mb: 2, fontWeight: 600 }}>
            Arbetstid och sysselsättning
          </Typography>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <InfoRow label="Sysselsättningsgrad" value={`${employmentPercentage}%`} />
          <InfoRow
            label="Heltidsstandard"
            value={
              employmentDetails?.fullTimeStandard
                ? getFulltimeStandardName(fulltimeStandards, employmentDetails.fullTimeStandard)
                : undefined
            }
            show={Boolean(employmentDetails?.fullTimeStandard)}
          />
          <InfoRow
            label="Tidtyp"
            value={
              employmentDetails?.workTimeTypeCode
                ? getWorkTimeTypeName(workTimeTypes, employmentDetails.workTimeTypeCode)
                : undefined
            }
            show={Boolean(employmentDetails?.workTimeTypeCode)}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          {isPartTime && (
            <>
              <InfoRow
                label="Ansökan om deltidsanställning"
                value={employmentDetails?.partTimeApplication ? 'Ja' : 'Nej'}
              />
              <InfoRow
                label="Omreglering p.g.a. sjukersättning"
                value={employmentDetails?.adjustmentDueToSicknessBenefit ? 'Ja' : 'Nej'}
              />
            </>
          )}
          <InfoRow
            label="Undantagen från övertidsersättning"
            value={employmentDetails?.exemptFromOvertimeCompensation ? 'Ja' : 'Nej'}
            show={Boolean(employmentDetails?.exemptFromOvertimeCompensation)}
          />
        </Grid>

        {employmentDetails?.salarySupplements && employmentDetails.salarySupplements.length > 0 && (
          <Grid size={12}>
            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" color="primary" sx={{ mb: 2, fontWeight: 600 }}>
              Lönetillägg
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {employmentDetails.salarySupplements.map((supplement, index) => (
                <Paper key={index} variant="outlined" sx={{ p: 2, bgcolor: 'action.hover' }}>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">
                        Typ
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {supplement.supplementNoteCode
                          ? getSalarySupplementNoteName(salarySupplementNotes, supplement.supplementNoteCode)
                          : '-'}
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 2 }}>
                      <Typography variant="caption" color="text.secondary">
                        Belopp
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {supplement.amount ?? '-'} kr
                      </Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 3 }}>
                      <Typography variant="caption" color="text.secondary">
                        Giltigt från
                      </Typography>
                      <Typography variant="body2">{supplement.validFrom ?? '-'}</Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 3 }}>
                      <Typography variant="caption" color="text.secondary">
                        Giltigt t.o.m
                      </Typography>
                      <Typography variant="body2">{supplement.validUntil ?? '-'}</Typography>
                    </Grid>
                    {supplement.notes && (
                      <Grid size={12}>
                        <Typography variant="caption" color="text.secondary">
                          Anteckningar
                        </Typography>
                        <Typography variant="body2">{supplement.notes}</Typography>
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
