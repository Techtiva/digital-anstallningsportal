'use client';

import { useState, useEffect } from 'react';
import {
  ExpandMore as ExpandMoreIcon,
  Person as PersonIcon,
  Assignment as AssignmentIcon,
  Settings as SettingsIcon,
  ContactSupport as SupportIcon,
  Info as InfoIcon,
} from '@mui/icons-material';
import {
  Box,
  Container,
  Typography,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Paper,
  Card,
  CardContent,
  Grid,
  Chip,
  Alert,
  CircularProgress,
} from '@mui/material';
import type { FAQ, QuickStartStep } from '@/types/faq';

export default function HelpPage() {
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetchFAQs();
  }, []);

  const fetchFAQs = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/faq');

      if (!response.ok) {
        throw new Error('Kunde inte hämta vanliga frågor');
      }

      const data = await response.json();
      setFaqs(data.faqs);
    } catch (err) {
      console.error('Error fetching FAQs:', err);
      setError('Ett fel uppstod vid hämtning av vanliga frågor');
    } finally {
      setLoading(false);
    }
  };

  const quickStartSteps: QuickStartStep[] = [
    {
      title: 'Skapa ny anställning',
      description: 'Klicka på &quot;Ny anställning&quot; i menyn och fyll i formuläret steg för steg.',
      icon: <AssignmentIcon sx={{ fontSize: 40 }} />,
    },
    {
      title: 'Granska dina ärenden',
      description: 'Under &quot;Mina ärenden&quot; kan du se alla dina anställningsärenden och deras status.',
      icon: <PersonIcon sx={{ fontSize: 40 }} />,
    },
    {
      title: 'Anpassa inställningar',
      description: 'Gå till &quot;Inställningar&quot; för att konfigurera hur du vill få notifikationer.',
      icon: <SettingsIcon sx={{ fontSize: 40 }} />,
    },
  ];

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 6 }}>
      <Container maxWidth="lg">
        {/* Header */}
        <Box sx={{ mb: 4 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
            <SupportIcon sx={{ fontSize: 40, color: 'primary.main' }} />
            <Typography variant="h4" component="h1" sx={{ fontWeight: 600 }}>
              Hjälp & Support
            </Typography>
          </Box>
          <Typography variant="body1" color="text.secondary">
            Välkommen till hjälpavsnittet för anställningsprocessen
          </Typography>
        </Box>

        {/* Quick Start Guide */}
        <Paper elevation={2} sx={{ p: 4, mb: 4 }}>
          <Typography variant="h5" sx={{ fontWeight: 600, mb: 3 }}>
            Kom igång
          </Typography>
          <Grid container spacing={3}>
            {quickStartSteps.map((step, index) => (
              <Grid size={{ xs: 12, md: 4 }} key={index}>
                <Card
                  elevation={0}
                  sx={{
                    height: '100%',
                    border: '2px solid',
                    borderColor: 'primary.main',
                    bgcolor: 'primary.50',
                  }}
                >
                  <CardContent sx={{ textAlign: 'center' }}>
                    <Box sx={{ color: 'primary.main', mb: 2 }}>{step.icon}</Box>
                    <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
                      {index + 1}. {step.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {step.description}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Paper>

        {/* Information Alert */}
        <Alert severity="info" icon={<InfoIcon />} sx={{ mb: 4 }}>
          <Typography variant="body2">
            <strong>Tips:</strong> Kom ihåg att spara dina ändringar regelbundet när du arbetar med
            anställningsärenden för att inte förlora ditt arbete.
          </Typography>
        </Alert>

        {/* FAQ Section */}
        <Paper elevation={2} sx={{ p: 4 }}>
          <Typography variant="h5" sx={{ fontWeight: 600, mb: 3 }}>
            Vanliga frågor
          </Typography>

          {(() => {
            if (loading) {
              return (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                  <CircularProgress />
                </Box>
              );
            }
            if (error) {
              return (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              );
            }
            if (faqs.length === 0) {
              return <Alert severity="info">Inga vanliga frågor finns tillgängliga just nu.</Alert>;
            }
            return (
            faqs.map((faq) => (
              <Accordion
                key={faq.id}
                sx={{
                  mb: 2,
                  '&:before': { display: 'none' },
                  boxShadow: 1,
                }}
              >
                <AccordionSummary
                  expandIcon={<ExpandMoreIcon />}
                  sx={{
                    bgcolor: 'action.hover',
                    '&:hover': { bgcolor: 'action.selected' },
                  }}
                >
                  <Typography sx={{ fontWeight: 500 }}>{faq.question}</Typography>
                </AccordionSummary>
                <AccordionDetails sx={{ pt: 2 }}>
                  <Typography color="text.secondary">{faq.answer}</Typography>
                </AccordionDetails>
              </Accordion>
            ))
            );
          })()}
        </Paper>

        {/* Contact Support */}
        <Paper
          elevation={2}
          sx={{
            p: 4,
            mt: 4,
            bgcolor: 'success.50',
            borderLeft: '4px solid',
            borderColor: 'success.main',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
            <SupportIcon sx={{ fontSize: 32, color: 'success.main' }} />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
                Behöver du mer hjälp?
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Om du inte hittar svar på din fråga, kontakta HR-avdelningen eller din IT-support.
              </Typography>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <Chip label="HR: hr@kommun.se" color="success" variant="outlined" />
                <Chip label="IT-support: support@kommun.se" color="success" variant="outlined" />
                <Chip label="Tel: 08-123 456 78" color="success" variant="outlined" />
              </Box>
            </Box>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
}
