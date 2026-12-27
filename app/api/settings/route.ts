import type { NextRequest } from 'next/server';
import {
  getAuthenticatedUser,
  unauthorized,
  badRequest,
  serverError,
  success,
} from '@/lib/api-auth';
import {
  getUserSettings,
  updateUserSettings,
  isValidEmail,
  isValidPhoneNumber,
} from '@/lib/db-settings';
import type { UpdateSettingsRequest } from '@/types/settings';

/**
 * GET /api/settings
 * Hämtar användarens inställningar
 */
export async function GET(req: NextRequest) {
  try {
    // Autentisering
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad för att se inställningar');
    }

    // Rate limiting

    // Hämta inställningar (skapar default om de inte finns)
    const settings = await getUserSettings(user.id);

    return success({ settings });
  } catch (error) {
    console.error('Error fetching settings:', error);
    return serverError('Ett fel uppstod vid hämtning av inställningar');
  }
}

/**
 * PUT /api/settings
 * Uppdaterar användarens inställningar
 */
export async function PUT(req: NextRequest) {
  try {
    // Autentisering
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad för att uppdatera inställningar');
    }

    // Rate limiting

    // Parse request body
    const body = (await req.json()) as UpdateSettingsRequest;

    // Validering
    if (body.notification_email && !isValidEmail(body.notification_email)) {
      return badRequest('Ogiltig e-postadress');
    }

    if (body.notification_phone && !isValidPhoneNumber(body.notification_phone)) {
      return badRequest('Ogiltigt telefonnummer. Använd format: 0701234567 eller +46701234567');
    }

    if (body.theme !== undefined && !['light', 'dark', 'system'].includes(body.theme)) {
      return badRequest('Ogiltigt tema');
    }

    // System-notifikationer kan inte stängas av
    if (body.notifications_system === false) {
      return badRequest('Systemnotifikationer kan inte stängas av');
    }

    // Uppdatera inställningar
    await updateUserSettings(user.id, body);

    // Hämta uppdaterade inställningar
    const settings = await getUserSettings(user.id);

    return success({
      message: 'Inställningar uppdaterade',
      settings,
    });
  } catch (error) {
    console.error('Error updating settings:', error);
    return serverError('Ett fel uppstod vid uppdatering av inställningar');
  }
}
