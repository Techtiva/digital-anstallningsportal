'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  People as PeopleIcon,
  Schedule as ScheduleIcon,
  CheckCircle as CheckCircleIcon,
  Add as AddIcon,
  Cancel as CancelIcon,
} from '@mui/icons-material';
import {
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  Box,
  CircularProgress,
  LinearProgress,
  Grow,
  Alert,
} from '@mui/material';
import { canCreateCasesRole } from '@/lib/rbac';
import type { DashboardStats } from '@/types/employment';

const Dashboard = () => {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [stats, setStats] = useState<DashboardStats>({
    ongoing: 0,
    pendingSignature: 0,
    completed: 0,
    cancelled: 0,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }

    void fetchStats();
  }, [session, status, router]);

  const fetchStats = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/dashboard');

      if (!response.ok) {
        if (response.status === 401) {
          router.push('/auth/signin');
          return;
        }
        throw new Error('Kunde inte hämta statistik');
      }

      const data = await response.json();
      setStats(data.stats);
    } catch (err) {
      console.error('Error fetching dashboard stats:', err);
      setError('Ett fel uppstod vid hämtning av statistik');
      // Sätt tom statistik vid fel
      setStats({
        ongoing: 0,
        pendingSignature: 0,
        completed: 0,
        cancelled: 0,
        total: 0,
      });
    } finally {
      setLoading(false);
    }
  };

  const calculatePercentage = (value: number): number => {
    if (stats.total === 0) return 0;
    return (value / stats.total) * 100;
  };

  const handleCreateNew = () => {
    router.push('/employment/new/step1');
  };

  if (loading || status === 'loading') {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress size={60} />
      </Box>
    );
  }

  // Kontrollera om användaren kan skapa nya anställningar
  const canCreateEmployment =
    canCreateCasesRole(session?.user?.role);

  return (
    <Grid container spacing={4}>
      {error && (
        <Grid size={{ xs: 12 }}>
          <Alert severity="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        </Grid>
      )}
      {/* Pågående anställningar */}
      <Grid size={{ xs: 12, md: 3 }}>
        <Grow in={!loading} timeout={500}>
          <Card
            elevation={6}
            sx={{
              height: '100%',
              transition: 'all 0.3s ease-in-out',
              '&:hover': {
                transform: 'translateY(-8px)',
                boxShadow: '0 12px 24px rgba(0,0,0,0.15)',
              },
            }}
          >
            <CardContent sx={{ p: 4 }}>
              <Box display="flex" alignItems="center" justifyContent="space-between" mb={3}>
                <Box
                  sx={{
                    bgcolor: 'primary.light',
                    borderRadius: '50%',
                    p: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <PeopleIcon sx={{ fontSize: 48, color: 'white' }} />
                </Box>
              </Box>
              <Typography variant="h6" component="div" color="text.secondary" gutterBottom>
                Pågående anställningar
              </Typography>
              <Typography
                variant="h2"
                component="div"
                sx={{ fontWeight: 700, mb: 2, color: 'primary.main' }}
              >
                {stats.ongoing}
              </Typography>
              <LinearProgress
                variant="determinate"
                value={calculatePercentage(stats.ongoing)}
                sx={{
                  height: 8,
                  borderRadius: 4,
                  bgcolor: 'action.disabledBackground',
                  '& .MuiLinearProgress-bar': {
                    borderRadius: 4,
                    bgcolor: 'primary.main',
                  },
                }}
              />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {calculatePercentage(stats.ongoing).toFixed(1)}% av totalt antal
              </Typography>
            </CardContent>
          </Card>
        </Grow>
      </Grid>

      {/* Pausade ärenden */}
      <Grid size={{ xs: 12, md: 3 }}>
        <Grow in={!loading} timeout={700}>
          <Card
            elevation={6}
            sx={{
              height: '100%',
              transition: 'all 0.3s ease-in-out',
              '&:hover': {
                transform: 'translateY(-8px)',
                boxShadow: '0 12px 24px rgba(0,0,0,0.15)',
              },
            }}
          >
            <CardContent sx={{ p: 4 }}>
              <Box display="flex" alignItems="center" justifyContent="space-between" mb={3}>
                <Box
                  sx={{
                    bgcolor: 'warning.light',
                    borderRadius: '50%',
                    p: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <ScheduleIcon sx={{ fontSize: 48, color: 'white' }} />
                </Box>
              </Box>
              <Typography variant="h6" component="div" color="text.secondary" gutterBottom>
                Pausade ärenden
              </Typography>
              <Typography
                variant="h2"
                component="div"
                sx={{ fontWeight: 700, mb: 2, color: 'warning.main' }}
              >
                {stats.pendingSignature}
              </Typography>
              <LinearProgress
                variant="determinate"
                value={calculatePercentage(stats.pendingSignature)}
                sx={{
                  height: 8,
                  borderRadius: 4,
                  bgcolor: 'action.disabledBackground',
                  '& .MuiLinearProgress-bar': {
                    borderRadius: 4,
                    bgcolor: 'warning.main',
                  },
                }}
              />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {calculatePercentage(stats.pendingSignature).toFixed(1)}% av totalt antal
              </Typography>
            </CardContent>
          </Card>
        </Grow>
      </Grid>

      {/* Avslutade anställningar */}
      <Grid size={{ xs: 12, md: 3 }}>
        <Grow in={!loading} timeout={900}>
          <Card
            elevation={6}
            sx={{
              height: '100%',
              transition: 'all 0.3s ease-in-out',
              '&:hover': {
                transform: 'translateY(-8px)',
                boxShadow: '0 12px 24px rgba(0,0,0,0.15)',
              },
            }}
          >
            <CardContent sx={{ p: 4 }}>
              <Box display="flex" alignItems="center" justifyContent="space-between" mb={3}>
                <Box
                  sx={{
                    bgcolor: 'success.light',
                    borderRadius: '50%',
                    p: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <CheckCircleIcon sx={{ fontSize: 48, color: 'white' }} />
                </Box>
              </Box>
              <Typography variant="h6" component="div" color="text.secondary" gutterBottom>
                Avslutade anställningar
              </Typography>
              <Typography
                variant="h2"
                component="div"
                sx={{ fontWeight: 700, mb: 2, color: 'success.main' }}
              >
                {stats.completed}
              </Typography>
              <LinearProgress
                variant="determinate"
                value={calculatePercentage(stats.completed)}
                sx={{
                  height: 8,
                  borderRadius: 4,
                  bgcolor: 'action.disabledBackground',
                  '& .MuiLinearProgress-bar': {
                    borderRadius: 4,
                    bgcolor: 'success.main',
                  },
                }}
              />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {calculatePercentage(stats.completed).toFixed(1)}% av totalt antal
              </Typography>
            </CardContent>
          </Card>
        </Grow>
      </Grid>

      {/* Avbrutna anställningar */}
      <Grid size={{ xs: 12, md: 3 }}>
        <Grow in={!loading} timeout={1100}>
          <Card
            elevation={6}
            sx={{
              height: '100%',
              transition: 'all 0.3s ease-in-out',
              '&:hover': {
                transform: 'translateY(-8px)',
                boxShadow: '0 12px 24px rgba(0,0,0,0.15)',
              },
            }}
          >
            <CardContent sx={{ p: 4 }}>
              <Box display="flex" alignItems="center" justifyContent="space-between" mb={3}>
                <Box
                  sx={{
                    bgcolor: 'error.light',
                    borderRadius: '50%',
                    p: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <CancelIcon sx={{ fontSize: 48, color: 'white' }} />
                </Box>
              </Box>
              <Typography variant="h6" component="div" color="text.secondary" gutterBottom>
                Avbrutna anställningar
              </Typography>
              <Typography
                variant="h2"
                component="div"
                sx={{ fontWeight: 700, mb: 2, color: 'error.main' }}
              >
                {stats.cancelled}
              </Typography>
              <LinearProgress
                variant="determinate"
                value={calculatePercentage(stats.cancelled)}
                sx={{
                  height: 8,
                  borderRadius: 4,
                  bgcolor: 'action.disabledBackground',
                  '& .MuiLinearProgress-bar': {
                    borderRadius: 4,
                    bgcolor: 'error.main',
                  },
                }}
              />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {calculatePercentage(stats.cancelled).toFixed(1)}% av totalt antal
              </Typography>
            </CardContent>
          </Card>
        </Grow>
      </Grid>

      {/* Snabbknapp för ny anställning - endast för användare med rätt behörighet */}
      {canCreateEmployment && (
        <Grid size={{ xs: 12 }}>
          <Grow in={!loading} timeout={1300}>
            <Card
              elevation={3}
              sx={{
                bgcolor: 'background.paper',
                color: 'text.primary',
                transition: 'all 0.3s ease-in-out',
                '&:hover': {
                  transform: 'scale(1.02)',
                  boxShadow: '0 16px 32px rgba(0, 0, 0, 0.1)',
                },
              }}
            >
              <CardContent sx={{ p: 4 }}>
                <Box
                  display="flex"
                  justifyContent="space-between"
                  alignItems="center"
                  flexWrap="wrap"
                  gap={3}
                >
                  <Box>
                    <Typography variant="h4" component="div" sx={{ mb: 1, fontWeight: 600 }}>
                      Skapa ny anställning
                    </Typography>
                    <Typography variant="body1" sx={{ opacity: 0.95 }}>
                      Påbörja en ny digital anställningsprocess och effektivisera er rekrytering
                    </Typography>
                  </Box>
                  <Button
                    variant="contained"
                    size="large"
                    startIcon={<AddIcon sx={{ fontSize: 28 }} />}
                    onClick={handleCreateNew}
                    sx={{
                      bgcolor: 'grey.100',
                      color: 'black',
                      px: 4,
                      py: 2,
                      fontSize: '1.1rem',
                      fontWeight: 600,
                      '&:hover': {
                        bgcolor: 'grey.200',
                        transform: 'scale(1.05)',
                      },
                      transition: 'all 0.2s ease-in-out',
                    }}
                  >
                    Ny anställning
                  </Button>
                </Box>
              </CardContent>
            </Card>
          </Grow>
        </Grid>
      )}
    </Grid>
  );
};

export default Dashboard;
