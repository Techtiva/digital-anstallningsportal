'use client';

import { Box, Typography } from '@mui/material';
import { useBranding } from './BrandingProvider';

/**
 * Loggans symbol: ett anställningsavtal med en bock – anställningen klar, digitalt. Färgerna följer
 * Utseende-inställningarna (huvudfärg som bakgrund, accentfärg som bock).
 */
export function LogoMark({ size = 36, primary, secondary }: { size?: number; primary?: string; secondary?: string }) {
  const branding = useBranding();
  const bg = primary ?? branding.primaryColor;
  const accent = secondary ?? branding.secondaryColor;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-hidden="true">
      <rect x="1" y="1" width="62" height="62" rx="14" fill={bg} stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
      {/* Avtalet, med vikt hörn */}
      <path d="M16 10 H34 L42 18 V48 a3 3 0 0 1 -3 3 H16 a3 3 0 0 1 -3 -3 V13 a3 3 0 0 1 3 -3 Z" fill="#ffffff" />
      <path d="M34 10 V15 a3 3 0 0 0 3 3 H42 Z" fill={bg} opacity="0.3" />
      {/* Textrader */}
      <g fill={bg} opacity="0.35">
        <rect x="18" y="23" width="17" height="3" rx="1.5" />
        <rect x="18" y="29" width="19" height="3" rx="1.5" />
        <rect x="18" y="35" width="11" height="3" rx="1.5" />
      </g>
      {/* Bocken: godkänd och signerad */}
      <circle cx="45" cy="45" r="11.5" fill={accent} stroke={bg} strokeWidth="3" />
      <path d="M39.5 45.2 L43.4 49 L50.5 41.6" fill="none" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Symbol + namn + undertext */
export function Logo({ inverted = false, size = 36 }: { inverted?: boolean; size?: number }) {
  const { appName, tagline } = useBranding();
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
      <LogoMark size={size} />
      <Box sx={{ lineHeight: 1 }}>
        <Typography component="span" sx={{ display: 'block', fontWeight: 800, fontSize: size * 0.5, letterSpacing: '-0.01em', color: inverted ? 'common.white' : 'text.primary', lineHeight: 1.1, whiteSpace: 'nowrap' }}>
          {appName}
        </Typography>
        {tagline && (
          <Typography component="span" sx={{ display: 'block', fontSize: size * 0.3, fontWeight: 500, opacity: 0.8, color: inverted ? 'common.white' : 'text.secondary', lineHeight: 1.2 }}>
            {tagline}
          </Typography>
        )}
      </Box>
    </Box>
  );
}
