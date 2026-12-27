'use client';

import { useEffect, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import CssBaseline from '@mui/material/CssBaseline';
import {
  ThemeProvider as MuiThemeProvider,
  createTheme,
  lighten,
  useColorScheme,
} from '@mui/material/styles';
import { fetchThemePreference } from '@/lib/settings-api';

// Shared accent colors; light and dark only differ in surfaces, text and primary
const accents = {
  success: {
    main: '#10b981', // Green
    light: '#34d399',
    dark: '#059669',
    contrastText: '#ffffff',
  },
  warning: {
    main: '#f59e0b', // Amber
    light: '#fbbf24',
    dark: '#d97706',
    contrastText: '#ffffff',
  },
  info: {
    main: '#06b6d4', // Cyan
    light: '#22d3ee',
    dark: '#0891b2',
    contrastText: '#ffffff',
  },
  error: {
    main: '#ef4444', // Red
    light: '#f87171',
    dark: '#dc2626',
    contrastText: '#ffffff',
  },
};

// Colors below reference CSS variables so they follow the active color scheme.
// Primary and secondary come from Systeminställningar > Utseende; MUI derives light/dark/contrast.
function buildTheme(brand: { primary: string; secondary: string }) {
  return createTheme({
    cssVariables: { colorSchemeSelector: 'class' },
    colorSchemes: {
      light: {
        palette: {
          ...accents,
          primary: { main: brand.primary },
          secondary: { main: brand.secondary },
          background: {
            default: '#ffffff', // Vit bakgrund
            paper: '#ffffff',
          },
          text: {
            primary: '#000000', // Svart text
            secondary: '#4b5563', // Mörkgrå för sekundär text
          },
          divider: '#e5e7eb',
        },
      },
      dark: {
        palette: {
          ...accents,
          // Ljusare varianter för kontrast mot mörk bakgrund
          primary: { main: lighten(brand.primary, 0.3) },
          secondary: { main: lighten(brand.secondary, 0.15) },
          background: {
            default: '#0b1120',
            paper: '#111827',
          },
          text: {
            primary: '#f3f4f6',
            secondary: '#9ca3af',
          },
          divider: '#374151',
        },
      },
    },
    typography: {
      fontFamily: [
        'Inter',
        'Roboto',
        '-apple-system',
        'BlinkMacSystemFont',
        '"Segoe UI"',
        'Arial',
        'sans-serif',
      ].join(','),
      h1: {
        fontWeight: 700,
        color: 'var(--mui-palette-text-primary)',
      },
      h2: {
        fontWeight: 700,
        color: 'var(--mui-palette-text-primary)',
      },
      h3: {
        fontWeight: 600,
        color: 'var(--mui-palette-text-primary)',
      },
      h4: {
        fontWeight: 600,
        color: 'var(--mui-palette-text-primary)',
      },
      h5: {
        fontWeight: 600,
        color: 'var(--mui-palette-text-primary)',
      },
      h6: {
        fontWeight: 600,
        color: 'var(--mui-palette-text-primary)',
      },
      body1: {
        color: 'var(--mui-palette-text-primary)',
      },
      body2: {
        color: 'var(--mui-palette-text-secondary)',
      },
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            borderRadius: 8,
            fontWeight: 500,
            boxShadow: 'none',
            '&:hover': {
              boxShadow: 'none',
            },
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 12,
            border: '1px solid var(--mui-palette-divider)',
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
          },
          elevation1: {
            boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
          },
          elevation2: {
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
          },
          elevation3: {
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
          },
        },
      },
      MuiTextField: {
        styleOverrides: {
          root: {
            '& .MuiOutlinedInput-root': {
              backgroundColor: 'var(--mui-palette-background-paper)',
              '&:hover .MuiOutlinedInput-notchedOutline': {
                borderColor: 'var(--mui-palette-primary-main)',
              },
              '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                borderColor: 'var(--mui-palette-primary-main)',
                borderWidth: 2,
              },
            },
          },
        },
      },
    },
  });
}

// Applies the theme saved in the user's settings once they are signed in
function SavedThemeSync() {
  const { status } = useSession();
  const { setMode } = useColorScheme();

  useEffect(() => {
    if (status !== 'authenticated') return;
    void fetchThemePreference().then((mode) => {
      if (mode) setMode(mode);
    });
  }, [status, setMode]);

  return null;
}

export default function ThemeProvider({
  children,
  primary,
  secondary,
}: {
  children: React.ReactNode;
  primary: string;
  secondary: string;
}) {
  const theme = useMemo(() => buildTheme({ primary, secondary }), [primary, secondary]);
  return (
    <MuiThemeProvider theme={theme} defaultMode="light">
      <CssBaseline />
      <SavedThemeSync />
      {children}
    </MuiThemeProvider>
  );
}
