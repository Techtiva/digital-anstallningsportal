'use client';

import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import {
  Menu as MenuIcon,
  Home as HomeIcon,
  Add as AddIcon,
  List as ListIcon,
  Settings as SettingsIcon,
  Help as HelpIcon,
  AccountCircle as AccountCircleIcon,
  Logout as LogoutIcon,
  AdminPanelSettings as AdminIcon,
} from '@mui/icons-material';
import {
  AppBar as MuiAppBar,
  Toolbar,
  Typography,
  Button,
  IconButton,
  Box,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  useMediaQuery,
  useTheme,
  Container,
  Menu,
  MenuItem,
  Avatar,
  Divider,
  Chip,
} from '@mui/material';
import { hasFullAccess } from '@/lib/rbac';
import { Logo } from './brand/Logo';
import NotificationsMenu from './NotificationsMenu';

const AppBarContent = () => {
  const { data: session } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileAnchor, setProfileAnchor] = useState<null | HTMLElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const theme = useTheme();
  // Under lg får namnet och menyn inte plats på en rad: menyn flyttas till sidopanelen
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'), {
    noSsr: true,
  });

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleProfileClick = (event: React.MouseEvent<HTMLElement>) => {
    setProfileAnchor(event.currentTarget);
  };

  const handleProfileClose = () => {
    setProfileAnchor(null);
  };

  const handleLogout = async () => {
    handleProfileClose();
    await signOut({ callbackUrl: '/auth/signin' });
  };

  const isAdmin = hasFullAccess(session?.user?.role);

  const menuItems = [
    { text: 'Startsida', icon: <HomeIcon />, path: '/' },
    { text: 'Ny anställning', icon: <AddIcon />, path: '/employment/new/step1' },
    { text: 'Mina ärenden', icon: <ListIcon />, path: '/employment/list' },
    ...(isAdmin ? [{ text: 'Administration', icon: <AdminIcon />, path: '/admin' }] : []),
    { text: 'Inställningar', icon: <SettingsIcon />, path: '/settings' },
    { text: 'Hjälp', icon: <HelpIcon />, path: '/help' },
  ];

  const handleNavigation = (path: string) => {
    router.push(path);
    if (isMobile) {
      setMobileOpen(false);
    }
  };

  const drawer = (
    <Box sx={{ width: 250, pt: 2 }}>
      <List>
        {menuItems.map((item) => (
          <ListItem key={item.text} disablePadding>
            <ListItemButton
              onClick={() => handleNavigation(item.path)}
              selected={pathname === item.path}
              sx={{
                '&.Mui-selected': {
                  bgcolor: 'primary.light',
                  color: 'primary.contrastText',
                  '&:hover': {
                    bgcolor: 'primary.main',
                  },
                },
              }}
            >
              <ListItemIcon sx={{ color: pathname === item.path ? 'white' : 'inherit' }}>
                {item.icon}
              </ListItemIcon>
              <ListItemText primary={item.text} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Box>
  );

  return (
    <>
      <MuiAppBar
        position="sticky"
        elevation={2}
        // Huvudfärgen från Systeminställningar > Utseende
        sx={{
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
        }}
      >
        <Container maxWidth="xl">
          <Toolbar>
            {isMobile && session && (
              <IconButton color="inherit" edge="start" onClick={handleDrawerToggle} sx={{ mr: 2 }}>
                <MenuIcon />
              </IconButton>
            )}

            <Box
              sx={{ flexGrow: 1, cursor: session ? 'pointer' : 'default', py: 1 }}
              onClick={() => session && handleNavigation('/')}
              aria-label="Till startsidan"
            >
              <Logo inverted size={34} />
            </Box>

            {!isMobile && session && (
              <Box sx={{ display: 'flex', gap: 1 }}>
                {menuItems.map((item) => (
                  <Button
                    key={item.text}
                    color="inherit"
                    startIcon={item.icon}
                    onClick={() => handleNavigation(item.path)}
                    sx={{
                      fontWeight: pathname === item.path ? 700 : 400,
                      borderBottom: pathname === item.path ? '3px solid white' : 'none',
                      borderRadius: 0,
                      px: 1.5,
                      whiteSpace: 'nowrap',
                      '&:hover': {
                        bgcolor: 'rgba(255, 255, 255, 0.1)',
                      },
                    }}
                  >
                    {item.text}
                  </Button>
                ))}
              </Box>
            )}

            {/* Notifikationer och Profil - Endast när inloggad */}
            {session && (
              <Box sx={{ display: 'flex', gap: 1, ml: 2 }}>
                <NotificationsMenu onViewAll={() => router.push('/notifications')} />

                <IconButton
                  color="inherit"
                  onClick={handleProfileClick}
                  sx={{
                    '&:hover': {
                      bgcolor: 'rgba(255, 255, 255, 0.1)',
                    },
                  }}
                >
                  <Avatar
                    src={session?.user?.image ?? undefined}
                    sx={{
                      width: 32,
                      height: 32,
                      bgcolor: 'secondary.main',
                      color: 'secondary.contrastText',
                    }}
                  >
                    {session?.user?.name?.charAt(0) ?? 'U'}
                  </Avatar>
                </IconButton>
              </Box>
            )}
          </Toolbar>
        </Container>
      </MuiAppBar>

      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={handleDrawerToggle}
        ModalProps={{
          keepMounted: true,
        }}
        sx={{
          display: { xs: 'block', lg: 'none' },
          '& .MuiDrawer-paper': { boxSizing: 'border-box', width: 250 },
        }}
      >
        {drawer}
      </Drawer>

      {/* Profil Menu */}
      <Menu
        anchorEl={profileAnchor}
        open={Boolean(profileAnchor)}
        onClose={handleProfileClose}
        disableScrollLock
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'right',
        }}
        transformOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
        sx={{ mt: 1 }}
      >
        <Box sx={{ px: 2, py: 1, minWidth: 250 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {session?.user?.name ?? 'Användare'}
            </Typography>
            {session?.user?.role && (
              <Chip
                label={session.user.role}
                size="small"
                color="primary"
                sx={{ height: 20, fontSize: '0.7rem' }}
              />
            )}
          </Box>
          <Typography variant="caption" color="text.secondary">
            {session?.user?.email ?? ''}
          </Typography>
        </Box>
        <Divider />
        <MenuItem
          onClick={() => {
            handleProfileClose();
            handleNavigation('/profile');
          }}
        >
          <ListItemIcon>
            <AccountCircleIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Min profil</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            handleProfileClose();
            handleNavigation('/settings');
          }}
        >
          <ListItemIcon>
            <SettingsIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Inställningar</ListItemText>
        </MenuItem>
        <Divider />
        <MenuItem onClick={handleLogout}>
          <ListItemIcon>
            <LogoutIcon fontSize="small" sx={{ color: 'error.main' }} />
          </ListItemIcon>
          <ListItemText sx={{ color: 'error.main' }}>Logga ut</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
};

// Installationsguiden har ingen meny: inget av det appbaren länkar till är konfigurerat ännu
const AppBar = () => (usePathname().startsWith('/setup') ? null : <AppBarContent />);

export default AppBar;
