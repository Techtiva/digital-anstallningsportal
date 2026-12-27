'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  Work as WorkIcon,
  Assignment as AssignmentIcon,
  Euro as EuroIcon,
  Gavel as GavelIcon,
  AdminPanelSettings as AdminIcon,
  BeachAccess as BeachAccessIcon,
  Handshake as HandshakeIcon,
  AccessTime as AccessTimeIcon,
  EventBusy as EventBusyIcon,
  Note as NoteIcon,
  Schedule as ScheduleIcon,
  Campaign as CampaignIcon,
  Email as EmailIcon,
  Login as LoginIcon,
  Palette as PaletteIcon,
  Science as EnvironmentIcon,
  Groups as GroupsIcon,
  AccountTree as DirectoryIcon,
  People as PeopleIcon,
  ReceiptLong as LogIcon,
  Badge as PopulationRegisterIcon,
  AccountBalance as ResponsibilityCodeIcon,
  Draw as SigningIcon,
  Phone as PhoneIcon,
} from '@mui/icons-material';
import {
  Box,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  Divider,
  CircularProgress,
} from '@mui/material';
import { hasFullAccess, isSystemAdminRole } from '@/lib/rbac';

const SIDEBAR_WIDTH = 240;

const adminNavItems = [
  { text: 'Titlar', icon: <WorkIcon fontSize="small" />, path: '/admin/titles' },
  {
    text: 'Anställningsformer',
    icon: <AssignmentIcon fontSize="small" />,
    path: '/admin/employment-types',
  },
  { text: 'Löneformer', icon: <EuroIcon fontSize="small" />, path: '/admin/salary-types' },
  { text: 'Regelverk', icon: <GavelIcon fontSize="small" />, path: '/admin/regulations' },
  {
    text: 'Semester/ferie',
    icon: <BeachAccessIcon fontSize="small" />,
    path: '/admin/leave-salary-options',
  },
  {
    text: 'Kollektivavtal',
    icon: <HandshakeIcon fontSize="small" />,
    path: '/admin/collective-agreements',
  },
  {
    text: 'Heltidsmått',
    icon: <AccessTimeIcon fontSize="small" />,
    path: '/admin/fulltime-standards',
  },
  {
    text: 'Tidsbegr. former',
    icon: <EventBusyIcon fontSize="small" />,
    path: '/admin/temporary-employment-types',
  },
  {
    text: 'Lönetillägg noteringar',
    icon: <NoteIcon fontSize="small" />,
    path: '/admin/salary-supplement-notes',
  },
  {
    text: 'Arbetstidstyper',
    icon: <ScheduleIcon fontSize="small" />,
    path: '/admin/work-time-types',
  },
  {
    text: 'Rekryteringsvägar',
    icon: <CampaignIcon fontSize="small" />,
    path: '/admin/recruitment-channels',
  },
];

// Systeminställningar: bara SystemAdmin (även skyddat i proxy och API)
export const systemNavItems = [
  { text: 'Miljö', icon: <EnvironmentIcon fontSize="small" />, path: '/admin/system/environment' },
  { text: 'Utseende', icon: <PaletteIcon fontSize="small" />, path: '/admin/system/appearance' },
  { text: 'Inloggning', icon: <LoginIcon fontSize="small" />, path: '/admin/system/login' },
  {
    text: 'Användarkatalog',
    icon: <DirectoryIcon fontSize="small" />,
    path: '/admin/system/directory',
  },
  { text: 'Roller & grupper', icon: <GroupsIcon fontSize="small" />, path: '/admin/system/roles' },
  { text: 'Telefonnummer', icon: <PhoneIcon fontSize="small" />, path: '/admin/system/phone' },
  {
    text: 'Ansvarskoder',
    icon: <ResponsibilityCodeIcon fontSize="small" />,
    path: '/admin/system/responsibility-codes',
  },
  { text: 'Användare', icon: <PeopleIcon fontSize="small" />, path: '/admin/system/users' },
  {
    text: 'Folkbokföring',
    icon: <PopulationRegisterIcon fontSize="small" />,
    path: '/admin/system/population-register',
  },
  { text: 'Signering', icon: <SigningIcon fontSize="small" />, path: '/admin/system/signing' },
  { text: 'E-post', icon: <EmailIcon fontSize="small" />, path: '/admin/system/email' },
  { text: 'Loggning', icon: <LogIcon fontSize="small" />, path: '/admin/system/logging' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }
    if (!hasFullAccess(session.user?.role)) {
      router.push('/unauthorized');
    }
  }, [session, status, router]);

  if (status === 'loading') {
    return (
      <Box
        sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (!session || !hasFullAccess(session.user?.role)) return null;

  return (
    <Box sx={{ display: 'flex', minHeight: 'calc(100vh - 64px)' }}>
      <Drawer
        variant="permanent"
        sx={{
          width: SIDEBAR_WIDTH,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: SIDEBAR_WIDTH,
            boxSizing: 'border-box',
            position: 'relative',
            height: '100%',
            border: 'none',
            borderRight: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
          },
        }}
      >
        <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
          <AdminIcon color="primary" fontSize="small" />
          <Typography variant="subtitle2" fontWeight={700} color="primary">
            Administration
          </Typography>
        </Box>
        <Divider />
        <NavList
          items={adminNavItems}
          pathname={pathname}
          onNavigate={(path) => router.push(path)}
        />
        {isSystemAdminRole(session.user?.role) && (
          <>
            <Divider sx={{ mt: 1 }} />
            <Typography
              variant="overline"
              color="text.secondary"
              sx={{ px: 2, pt: 1.5, display: 'block' }}
            >
              Systeminställningar
            </Typography>
            <NavList
              items={systemNavItems}
              pathname={pathname}
              onNavigate={(path) => router.push(path)}
            />
          </>
        )}
      </Drawer>

      <Box
        component="main"
        sx={{ flexGrow: 1, p: 4, bgcolor: 'background.default', minHeight: '100%' }}
      >
        {children}
      </Box>
    </Box>
  );
}

function NavList({
  items,
  pathname,
  onNavigate,
}: {
  items: { text: string; icon: React.ReactNode; path: string }[];
  pathname: string;
  onNavigate: (path: string) => void;
}) {
  return (
    <List dense sx={{ pt: 1 }}>
      {items.map((item) => {
        const selected = pathname.startsWith(item.path);
        return (
          <ListItem key={item.text} disablePadding>
            <ListItemButton
              onClick={() => onNavigate(item.path)}
              selected={selected}
              sx={{
                mx: 1,
                borderRadius: 1,
                '&.Mui-selected': {
                  bgcolor: 'primary.main',
                  color: 'white',
                  '& .MuiListItemIcon-root': { color: 'white' },
                  '&:hover': { bgcolor: 'primary.dark' },
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: 32 }}>{item.icon}</ListItemIcon>
              <ListItemText
                primary={item.text}
                primaryTypographyProps={{
                  variant: 'body2',
                  fontWeight: selected ? 600 : 400,
                  // Temat sätter textfärg på typografin; ärv vitt på markerad rad
                  color: selected ? 'inherit' : undefined,
                }}
              />
            </ListItemButton>
          </ListItem>
        );
      })}
    </List>
  );
}
