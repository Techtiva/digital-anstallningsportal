import { brandingSchema, fallbacks, type BrandingSettings } from './settings/schema';
import { getSettings } from './settings/store';

/**
 * Tjänstens namn och färger (Systeminställningar > Utseende). Läses på servern; går databasen inte
 * att nå (t.ex. under bygget) används standardvärdena.
 */
export async function getBranding(): Promise<BrandingSettings> {
  try {
    return await getSettings('branding');
  } catch {
    const defaults = brandingSchema.parse({});
    return { ...defaults, appName: fallbacks.branding.appName, tagline: fallbacks.branding.tagline ?? '' };
  }
}
