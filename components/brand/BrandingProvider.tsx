'use client';

import { createContext, useContext } from 'react';
import type { BrandingSettings } from '@/lib/settings/schema';

const BrandingContext = createContext<BrandingSettings>({
  appName: 'Digital anställningsportal',
  tagline: '',
  primaryColor: '#1b4d7a',
  secondaryColor: '#f2a33a',
});

/** Gör tjänstens namn och färger tillgängliga för klientkomponenter (läses i rotlayouten) */
export function BrandingProvider({ value, children }: { value: BrandingSettings; children: React.ReactNode }) {
  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
}

export const useBranding = () => useContext(BrandingContext);
