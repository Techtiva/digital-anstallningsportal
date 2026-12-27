import type { NextRequest } from 'next/server';
import {
  getAuthenticatedUser,
  unauthorized,
  forbidden,
  notFound,
  serverError,
  success,
} from '@/lib/api-auth';
import pool from '@/lib/db';
import { userHasAccessToCase } from '@/lib/db-cases';
import { hasFullAccess } from '@/lib/rbac';
import type { RowDataPacket } from 'mysql2/promise';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/employment/draft/[id]
 * Hämtar ett utkast och konverterar det till formulärformat
 */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { id: caseId } = await context.params;

    // Autentisering
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad');
    }

    // Kontrollera åtkomst (RBAC)
    const seesAllCases = hasFullAccess(user.role);
    const hasAccess = await userHasAccessToCase(caseId, user.id, seesAllCases);

    if (!hasAccess) {
      return forbidden('Du har inte behörighet att se detta ärende');
    }

    // Hämta ärendet och alla relaterade data
    const connection = await pool.getConnection();
    try {
      // Kontrollera att ärendet existerar och är ett utkast
      const [caseRows] = await connection.execute<RowDataPacket[]>(
        `SELECT ec.id, ec.case_number, cs.code as status_code
         FROM employment_cases_new ec
         JOIN case_statuses cs ON ec.status_id = cs.id
         WHERE ec.id = ?`,
        [caseId]
      );

      if (caseRows.length === 0) {
        return notFound('Ärendet kunde inte hittas');
      }

      if (caseRows[0].status_code !== 'DRAFT') {
        return forbidden('Detta ärende är inte ett utkast');
      }

      const caseNumber = caseRows[0].case_number;

      // Hämta employment_details med all information
      const [detailsRows] = await connection.execute<RowDataPacket[]>(
        `SELECT
          ed.*,
          e.personal_number,
          e.first_name,
          e.last_name,
          e.email,
          e.phone,
          e.address,
          e.postal_code,
          e.city
         FROM employment_details ed
         LEFT JOIN employees e ON e.id = ed.employee_id
         WHERE ed.case_id = ?`,
        [caseId]
      );

      const details = detailsRows.length > 0 ? detailsRows[0] : null;

      // Hämta konteringsrader
      const [accountingRows] = await connection.execute<RowDataPacket[]>(
        `SELECT responsibility_code, operation, activity, project, object, counterpart,
                percentage, valid_from, valid_to, description, sort_order
         FROM accounting_rows
         WHERE case_id = ?
         ORDER BY sort_order ASC`,
        [caseId]
      );

      // Hämta registerutdrag om employment_details finns
      let registerExtracts: RowDataPacket[] = [];
      if (details?.id) {
        const [extractRows] = await connection.execute<RowDataPacket[]>(
          `SELECT ret.code as extract_type_code, ere.issued_date, ere.valid_until, ere.notes
           FROM employee_register_extracts ere
           JOIN register_extract_types ret ON ere.extract_type_id = ret.id
           WHERE ere.employment_detail_id = ?`,
          [details.id]
        );
        registerExtracts = extractRows;
      }

      // Hämta lönetillägg om employment_details finns
      let salarySupplements: RowDataPacket[] = [];
      if (details?.id) {
        const [supplementRows] = await connection.execute<RowDataPacket[]>(
          `SELECT supplement_note_code, amount, valid_from, valid_until, notes
           FROM salary_supplements
           WHERE employment_detail_id = ?`,
          [details.id]
        );
        salarySupplements = supplementRows;
      }

      // Helper function to format date to YYYY-MM-DD
      const formatDateForForm = (date: unknown): string => {
        if (!date) return '';
        try {
          const d = new Date(date as string | number | Date);
          const year = d.getFullYear();
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        } catch {
          return '';
        }
      };

      // Konvertera till formulärformat
      const formData = {
        recruiter: {
          responsibilityCode: details?.responsibility_code ?? '',
        },
        employee: {
          personalNumber: details?.personal_number ?? '',
          firstName: details?.first_name ?? '',
          lastName: details?.last_name ?? '',
          email: details?.email ?? '',
          phone: details?.phone ?? '',
          address: details?.address ?? '',
          postalCode: details?.postal_code ?? '',
          city: details?.city ?? '',
          recruitmentPath: details?.recruitment_path ?? '',
          registerExtracts: registerExtracts.map((extract) => ({
            extractTypeCode: extract.extract_type_code as string,
            issuedDate: formatDateForForm(extract.issued_date),
            validUntil: formatDateForForm(extract.valid_until),
            notes: extract.notes as string | null,
          })),
        },
        employmentDetails: {
          jobTitle: details?.position_id ?? '',
          position: details?.position_id ?? '',
          employmentType: details?.employment_type_id ?? '',
          temporaryEmploymentType: details?.temporary_employment_type_id ?? '',
          startDate: formatDateForForm(details?.employment_date),
          endDate: formatDateForForm(details?.last_employment_day),
          employmentLevel: details?.employment_percentage ?? '',
          workplace: details?.workplace ?? '',
          collectiveAgreement: details?.collective_agreement_id ?? '',
          regulations: details?.regulation_id ?? '',
          regulation: details?.regulation_id ?? '',
          holidayType: details?.leave_salary_option_id ?? '',
          leaveSalaryOption: details?.leave_salary_option_id ?? '',
          workingHours: details?.working_hours ?? '',
          fullTimeStandard: details?.fulltime_standard_id ?? '',
          fulltimeStandard: details?.fulltime_standard_id ?? '',
          secondaryOccupation: details?.secondary_occupation ?? false,
          secondaryOccupationDescription: details?.secondary_occupation_description ?? '',
          repeatedTemporaryEmployment: details?.repeated_temporary_employment ?? false,
          requiresCriminalRecord: details?.criminal_record_required ? 'true' : 'false',
          criminalRecordRequired: Boolean(details?.criminal_record_required),
          criminalRecordValidUntil: formatDateForForm(details?.criminal_record_valid_until),
          exemptFromOvertimeCompensation: details?.overtime_exemption ?? false,
          workTimeTypeCode: details?.work_time_type_code ?? '',
          workTimeType: details?.work_time_type_code ?? '',
          partTimeApplication: details?.part_time_application ?? false,
          adjustmentDueToSicknessBenefit: details?.adjustment_due_to_sickness_benefit ?? false,
          manager: details?.manager_user_id ?? '',
          salaryType: details?.salary_type_id ?? '',
          salarySupplements: salarySupplements.map((supplement) => ({
            supplementNoteCode: supplement.supplement_note_code as string,
            amount: supplement.amount as number,
            validFrom: formatDateForForm(supplement.valid_from),
            validUntil: formatDateForForm(supplement.valid_until),
            notes: supplement.notes as string | null,
          })),
        },
        salaryInfo: {
          monthlySalary: details?.salary ? Math.round(details.salary) : '',
          hourlySalary: details?.hourly_salary ? Math.round(details.hourly_salary) : '',
          salaryType: details?.salary_type_id ?? '',
          sections: accountingRows.map((row) => ({
            responsibilityCode: row.responsibility_code as string,
            operation: row.operation as string,
            activity: row.activity as string,
            project: row.project as string,
            object: row.object as string,
            counterpart: row.counterpart as string,
            percentage: row.percentage as number,
            validFrom: formatDateForForm(row.valid_from),
            validTo: formatDateForForm(row.valid_to),
            description: row.description as string | null,
          })),
        },
      };

      return success({
        caseId: caseId,
        caseNumber: caseNumber,
        formData,
      });
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Error loading draft:', error);
    return serverError('Ett fel uppstod vid hämtning av utkast');
  }
}
