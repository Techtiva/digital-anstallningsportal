import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  applyRateLimit,
  badRequest,
  forbidden,
  getAuthenticatedUser,
  notFound,
  serverError,
  success,
  unauthorized,
} from '@/lib/api-auth';
import { loadCaseFormData } from '@/lib/case-form-data';
import { userHasAccessToCase } from '@/lib/db-cases';
import { canCreateCasesRole, hasFullAccess } from '@/lib/rbac';
import { createTemplate, listTemplates } from '@/lib/templates/db';
import { pickTemplateData, TEMPLATE_GROUP_KEYS } from '@/lib/templates/fields';

const createSchema = z.object({
  caseId: z.coerce.number().int().positive(),
  name: z.string().trim().min(1, 'Ange ett namn på mallen').max(100),
  description: z.string().trim().max(500).default(''),
  groups: z
    .array(z.enum(TEMPLATE_GROUP_KEYS as [string, ...string[]], { message: 'Okänd uppgift i mallen' }))
    .min(1, 'Välj minst en uppgift att ta med'),
});

/**
 * GET /api/templates
 * Den inloggades anställningsmallar
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad');
    }
    if (!canCreateCasesRole(user.role)) {
      return forbidden('Du har inte behörighet att använda mallar');
    }

    return success({ templates: await listTemplates(user.id) });
  } catch (error) {
    console.error('Error fetching templates:', error);
    return serverError('Ett fel uppstod vid hämtning av mallar');
  }
}

/**
 * POST /api/templates
 * Sparar valda delar av ett ärende som mall
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad');
    }
    if (!canCreateCasesRole(user.role)) {
      return forbidden('Du har inte behörighet att skapa mallar');
    }

    const rateLimitResponse = await applyRateLimit(user.id, 20, 60_000);
    if (rateLimitResponse) return rateLimitResponse;

    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return badRequest(parsed.error.issues[0]?.message ?? 'Ogiltig mall');
    }
    const { caseId, name, description, groups } = parsed.data;

    if (!(await userHasAccessToCase(String(caseId), user.id, hasFullAccess(user.role)))) {
      return forbidden('Du har inte behörighet till ärendet');
    }
    const source = await loadCaseFormData(String(caseId));
    if (!source) {
      return notFound('Ärendet kunde inte hittas');
    }

    const template = await createTemplate(user.id, {
      name,
      description,
      groups,
      formData: pickTemplateData(source.formData, groups),
      sourceCaseId: caseId,
    });
    return success({ template, message: `Mallen "${name}" har sparats` }, 201);
  } catch (error) {
    console.error('Error creating template:', error);
    return serverError('Ett fel uppstod när mallen skulle sparas');
  }
}
