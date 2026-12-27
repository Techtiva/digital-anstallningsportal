import InitColorSchemeScript from '@mui/material/InitColorSchemeScript';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v16-appRouter';
import AppBar from '@/components/AppBar';
import { BrandingProvider } from '@/components/brand/BrandingProvider';
import { ConfirmProvider } from '@/components/common/ConfirmProvider';
import SessionProvider from '@/components/SessionProvider';
import ThemeProvider from '@/components/ThemeProvider';
import { getBranding } from '@/lib/branding';
import type { Metadata } from 'next';
import './globals.css';

// Namn och färger kommer från Systeminställningar > Utseende och läses vid varje begäran
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { appName, tagline } = await getBranding();
  // Utan undertext beskriver namnet tjänsten
  return { title: appName, description: tagline || appName };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const branding = await getBranding();
  return (
    // The color scheme class is set on <html> before hydration, so React must not compare it
    <html lang="sv" suppressHydrationWarning>
      <body>
        {/* Applies the stored light/dark choice before first paint, avoiding a flash of the wrong theme */}
        <InitColorSchemeScript attribute="class" defaultMode="light" />
        {/* Collects MUI's Emotion styles into <head> during SSR; without it they are inlined in the body and hydration fails */}
        <AppRouterCacheProvider>
          <SessionProvider>
            <BrandingProvider value={branding}>
              <ThemeProvider primary={branding.primaryColor} secondary={branding.secondaryColor}>
                <ConfirmProvider>
                  <AppBar />
                  {children}
                </ConfirmProvider>
              </ThemeProvider>
            </BrandingProvider>
          </SessionProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
