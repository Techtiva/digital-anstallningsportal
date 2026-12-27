import type { NextRequest } from 'next/server';
import {
  getAuthenticatedUser,
  unauthorized,
  forbidden,
  serverError,
  success,
} from '@/lib/api-auth';
import { getCasesByUserId, createCase, generateCaseId, logCaseHistory } from '@/lib/db-cases';
import { hasFullAccess, canCreateCasesRole } from '@/lib/rbac';

/**
 * GET /api/cases
 * Hämtar alla ärenden som användaren har tillgång till
 * Query params: status, search
 */
export async function GET(req: NextRequest) {
  try {
    // Autentisering
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad för att se ärenden');
    }

    // Hämta query params
    const searchParams = req.nextUrl.searchParams;
    const status = searchParams.get('status') ?? undefined;
    const search = searchParams.get('search') ?? undefined;

    // Hämta ärenden med RBAC
    const seesAllCases = hasFullAccess(user.role);
    const cases = await getCasesByUserId(user.id, seesAllCases, {
      status,
      search,
    });

    return success({ cases, total: cases.length });
  } catch (error) {
    console.error('Error fetching cases:', error);
    return serverError('Ett fel uppstod vid hämtning av ärenden');
  }
}

/**
 * POST /api/cases
 * Skapar ett nytt ärende
 * Kräver roll: SystemAdmin, HR, Chef eller Administrator
 */
export async function POST(req: NextRequest) {
  try {
    // Autentisering
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad för att skapa ärenden');
    }

    // Auktorisering - SystemAdmin, HR, Chef eller Administrator
    const canCreate = canCreateCasesRole(user.role);
    if (!canCreate) {
      return forbidden('Du har inte behörighet att skapa ärenden');
    }

    // Parse request body
    const body = await req.json();

    // Validering av required fields
    const requiredFields = [
      'employee_name',
      'employee_personal_number',
      'employment_title',
      'employment_type',
      'start_date',
      'work_percentage',
    ];

    for (const field of requiredFields) {
      if (!body[field]) {
        return success({ error: `Fältet ${field} är obligatoriskt` }, 400);
      }
    }

    // Generera unikt case ID
    const caseId = await generateCaseId();

    // Skapa ärendet
    const caseData = {
      id: caseId,
      created_by: user.id,
      status: 'Pågående' as const,
      employee_name: body.employee_name,
      employee_personal_number: body.employee_personal_number,
      employee_email: body.employee_email ?? null,
      employee_phone: body.employee_phone ?? null,
      employee_address: body.employee_address ?? null,
      employment_title: body.employment_title,
      employment_type: body.employment_type,
      employment_subtype: body.employment_subtype ?? null,
      start_date: body.start_date,
      end_date: body.end_date ?? null,
      work_percentage: parseFloat(body.work_percentage),
      workplace: body.workplace ?? null,
      department: body.department ?? null,
      salary_type: body.salary_type ?? null,
      salary_amount: body.salary_amount ? parseFloat(body.salary_amount) : null,
      collective_agreement: body.collective_agreement ?? null,
      recruiter_name: body.recruiter_name ?? null,
      recruiter_email: body.recruiter_email ?? null,
      recruiter_phone: body.recruiter_phone ?? null,
      responsibility_code: body.responsibility_code ?? null,
      manager_userid: user.id,
    };

    await createCase(caseData);

    // Logga händelsen
    await logCaseHistory(
      caseId,
      user.id,
      'created',
      undefined,
      undefined,
      undefined,
      'Ärende skapat'
    );

    return success({ caseId, message: 'Ärende skapat' }, 201);
  } catch (error) {
    console.error('Error creating case:', error);
    return serverError('Ett fel uppstod vid skapande av ärende');
  }
}
