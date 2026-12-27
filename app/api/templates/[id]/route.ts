import type { NextRequest } from 'next/server';
import {
  badRequest,
  getAuthenticatedUser,
  notFound,
  serverError,
  success,
  unauthorized,
} from '@/lib/api-auth';
import { deleteTemplate } from '@/lib/templates/db';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * DELETE /api/templates/[id]
 * Tar bort en av den inloggades mallar
 */
export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad');
    }

    const id = Number((await context.params).id);
    if (!Number.isInteger(id) || id <= 0) {
      return badRequest('Ogiltigt mall-ID');
    }

    if (!(await deleteTemplate(user.id, id))) {
      return notFound('Mallen kunde inte hittas');
    }
    return success({ message: 'Mallen har tagits bort' });
  } catch (error) {
    console.error('Error deleting template:', error);
    return serverError('Ett fel uppstod när mallen skulle tas bort');
  }
}
