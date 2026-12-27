import type { NextRequest } from 'next/server';
import { badRequest, notFound, serverError } from '@/lib/api-auth';
import { canEncrypt, SettingsKeyMissingError } from '@/lib/settings/crypto';
import { requireSystemAdmin } from '@/lib/settings/http';
import { isEditableSection } from '@/lib/settings/schema';
import { getRedactedSettings, saveSettings, SettingsValidationError } from '@/lib/settings/store';

interface RouteContext {
  params: Promise<{ section: string }>;
}

/**
 * GET /api/admin/system/settings/[section]
 * Inställningarna för ett område; hemligheter skickas aldrig, bara om de är satta
 */
export async function GET(req: NextRequest, context: RouteContext) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  const { section } = await context.params;
  if (!isEditableSection(section)) return notFound('Okänt inställningsområde');

  try {
    return Response.json({
      ...(await getRedactedSettings(section)),
      canStoreSecrets: canEncrypt(),
    });
  } catch (error) {
    console.error(`Error reading settings ${section}:`, error);
    return serverError('Kunde inte läsa inställningarna');
  }
}

/**
 * PUT /api/admin/system/settings/[section]
 * Body: { value, clearSecrets?: string[] }. En tom hemlighet behåller den sparade.
 */
export async function PUT(req: NextRequest, context: RouteContext) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;
  const { section } = await context.params;
  if (!isEditableSection(section)) return notFound('Okänt inställningsområde');

  try {
    const body = (await req.json()) as { value?: unknown; clearSecrets?: string[] };
    await saveSettings(section, body.value, auth.user.id, body.clearSecrets ?? []);
    console.warn(`Settings ${section} changed by ${auth.user.email}`);
    return Response.json(await getRedactedSettings(section));
  } catch (error) {
    if (error instanceof SettingsValidationError) {
      return Response.json({ error: 'Kontrollera fälten', issues: error.issues }, { status: 400 });
    }
    if (error instanceof SettingsKeyMissingError) {
      return badRequest(
        'Hemligheter kan inte sparas: SETTINGS_ENCRYPTION_KEY saknas i serverns miljö'
      );
    }
    console.error(`Error saving settings ${section}:`, error);
    return serverError('Kunde inte spara inställningarna');
  }
}
