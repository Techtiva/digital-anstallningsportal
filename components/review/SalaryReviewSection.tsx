'use client';

import { AttachMoney as MoneyIcon } from '@mui/icons-material';
import { Paper, Box, Typography, Divider, Chip } from '@mui/material';
import Grid from '@mui/material/Grid';
import { InfoRow } from './InfoRow';
import { SectionHeader } from './SectionHeader';

interface SalarySection {
  percentage: number;
  responsibilityCode?: string;
  operation?: string;
  activity?: string;
  project?: string;
  object?: string;
}

interface SalaryInfoData {
  monthlySalary?: number | null;
  hourlyWage?: number | null;
  sections?: SalarySection[];
}

interface SalaryReviewSectionProps {
  salaryInfo?: SalaryInfoData;
  editPath?: string;
}

export function SalaryReviewSection({ salaryInfo, editPath }: SalaryReviewSectionProps) {
  return (
    <Paper elevation={1} sx={{ p: 3 }}>
      <SectionHeader
        icon={<MoneyIcon />}
        title="Lön & Kontering"
        step={4}
        color="info.main"
        editPath={editPath}
      />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <InfoRow
            label="Månadslön"
            value={salaryInfo?.monthlySalary ? `${salaryInfo.monthlySalary} SEK` : undefined}
            show={Boolean(salaryInfo?.monthlySalary)}
          />
          <InfoRow
            label="Timlön"
            value={salaryInfo?.hourlyWage ? `${salaryInfo.hourlyWage} SEK` : undefined}
            show={Boolean(salaryInfo?.hourlyWage)}
          />
        </Grid>

        {salaryInfo?.sections && salaryInfo.sections.length > 0 && (
          <Grid size={12}>
            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" color="primary" sx={{ mb: 2, fontWeight: 600 }}>
              Konteringsrader
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {salaryInfo.sections.map((section, index) => (
                <Paper key={index} variant="outlined" sx={{ p: 2, bgcolor: 'action.hover' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
                    <Chip label={`${section.percentage}%`} color="primary" size="small" />
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Rad {index + 1}
                    </Typography>
                  </Box>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">
                        Ansvarskod
                      </Typography>
                      <Typography variant="body2">{section.responsibilityCode ?? '-'}</Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">
                        Verksamhet
                      </Typography>
                      <Typography variant="body2">{section.operation ?? '-'}</Typography>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <Typography variant="caption" color="text.secondary">
                        Aktivitet
                      </Typography>
                      <Typography variant="body2">{section.activity ?? '-'}</Typography>
                    </Grid>
                    {section.object && (
                      <Grid size={{ xs: 6, sm: 4 }}>
                        <Typography variant="caption" color="text.secondary">
                          Objekt
                        </Typography>
                        <Typography variant="body2">{section.object}</Typography>
                      </Grid>
                    )}
                    {section.project && (
                      <Grid size={{ xs: 6, sm: 4 }}>
                        <Typography variant="caption" color="text.secondary">
                          Projekt
                        </Typography>
                        <Typography variant="body2">{section.project}</Typography>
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
