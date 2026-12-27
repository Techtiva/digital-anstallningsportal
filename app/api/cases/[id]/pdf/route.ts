import type { NextRequest } from 'next/server';
import {
  applyRateLimit,
  badRequest,
  forbidden,
  getAuthenticatedUser,
  notFound,
  serverError,
  unauthorized,
} from '@/lib/api-auth';
import { getBranding } from '@/lib/branding';
import { mapApiToUi } from '@/lib/case-detail-mapper';
import { loadCaseDetail, logCaseHistory, userHasAccessToCase } from '@/lib/db-cases';
import { renderCasePdfHtml } from '@/lib/pdf/case-pdf-html';
import { htmlToPdf, PdfServiceError } from '@/lib/pdf/gotenberg';
import { hasFullAccess } from '@/lib/rbac';
import type { CaseDetailResponse } from '@/types/case-detail';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/cases/[id]/pdf
 * Exporterar ärendet med all information som PDF och loggar exporten i ärendehistoriken
 */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { id: caseId } = await context.params;

    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad');
    }

    const rateLimitResponse = await applyRateLimit(user.id, 20, 60_000);
    if (rateLimitResponse) return rateLimitResponse;

    const seesAllCases = hasFullAccess(user.role);
    if (!(await userHasAccessToCase(caseId, user.id, seesAllCases))) {
      return forbidden('Du har inte behörighet att exportera detta ärende');
    }

    const detail = (await loadCaseDetail(caseId)) as CaseDetailResponse | null;
    if (!detail) {
      return notFound('Ärendet kunde inte hittas');
    }

    const uiCase = mapApiToUi(
      detail.case,
      detail.history,
      detail.accountingRows,
      detail.registerExtracts,
      detail.salarySupplements,
      detail.signatures
    );
    // Bara avslutade anställningar kan exporteras
    if (uiCase.status !== 'completed') {
      return badRequest('PDF kan bara skapas för avslutade anställningar');
    }

    const pdf = await htmlToPdf(renderCasePdfHtml(uiCase, user.name ?? user.email, new Date(), await getBranding()));

    // Loggas först när PDF:en faktiskt har skapats
    await logCaseHistory(caseId, user.id, 'exported');

    return new Response(pdf, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="anstallningsarende-${encodeURIComponent(caseId)}.pdf"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (error instanceof PdfServiceError) {
      console.error('PDF export failed:', error.message);
      return Response.json({ error: 'PDF-tjänsten är inte tillgänglig just nu' }, { status: 502 });
    }
    console.error('Error exporting case as PDF:', error);
    return serverError('Ett fel uppstod vid export av ärendet');
  }
}
