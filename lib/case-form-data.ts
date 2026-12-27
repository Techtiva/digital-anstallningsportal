/**
 * Server-only: läser ett ärende i formulärets format. Används vid redigering och när en mall
 * sparas från ett ärende.
 */
import pool from '@/lib/db';
import { DEFAULT_WORK_TIME_TYPE_CODE } from '@/lib/reference-data-helpers';
import type { RowDataPacket } from 'mysql2/promise';

export interface CaseFormData {
  caseId: string;
  caseNumber: string | null;
  statusCode: string;
  formData: {
    recruiter: Record<string, unknown>;
    employee: Record<string, unknown>;
    employmentDetails: Record<string, unknown>;
    salaryInfo: Record<string, unknown>;
  };
}

// Datum till YYYY-MM-DD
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

/** Hämtar ärendet och alla relaterade data i formulärformat, eller null om det inte finns */
export async function loadCaseFormData(caseId: string): Promise<CaseFormData | null> {
  const connection = await pool.getConnection();
  try {
    const [caseRows] = await connection.execute<RowDataPacket[]>(
      `SELECT ec.id, ec.case_number, cs.code as status_code
       FROM employment_cases_new ec
       JOIN case_statuses cs ON ec.status_id = cs.id
       WHERE ec.id = ?`,
      [caseId]
    );

    if (caseRows.length === 0) {
      return null;
    }

    const caseNumber = caseRows[0].case_number as string | null;
    const statusCode = caseRows[0].status_code as string;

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
        e.city,
        p.name AS position_name
       FROM employment_details ed
       LEFT JOIN employees e ON e.id = ed.employee_id
       LEFT JOIN positions p ON p.id = ed.position_id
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

    // Konvertera till formulärformat. Flaggor blir boolean och tomma kolumner tomma strängar,
    // som formuläret och valideringen förväntar sig.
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
          notes: (extract.notes as string | null) ?? '',
        })),
      },
      employmentDetails: {
        // Formulärets befattningslista använder namnet som värde, inte ID:t
        jobTitle: details?.position_name ?? '',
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
        secondaryOccupation: Boolean(details?.secondary_occupation),
        secondaryOccupationDescription: details?.secondary_occupation_description ?? '',
        repeatedTemporaryEmployment: Boolean(details?.repeated_temporary_employment),
        requiresCriminalRecord: details?.criminal_record_required ? 'true' : 'false',
        criminalRecordRequired: Boolean(details?.criminal_record_required),
        criminalRecordValidUntil: formatDateForForm(details?.criminal_record_valid_until),
        exemptFromOvertimeCompensation: Boolean(details?.overtime_exemption),
        // Ingen sparad tidtyp betyder ingen särskild tidtyp
        workTimeTypeCode: details?.work_time_type_code ?? DEFAULT_WORK_TIME_TYPE_CODE,
        workTimeType: details?.work_time_type_code ?? DEFAULT_WORK_TIME_TYPE_CODE,
        partTimeApplication: Boolean(details?.part_time_application),
        adjustmentDueToSicknessBenefit: Boolean(details?.adjustment_due_to_sickness_benefit),
        manager: details?.manager_user_id ?? '',
        salaryType: details?.salary_type_id ?? '',
        salarySupplements: salarySupplements.map((supplement) => ({
          supplementNoteCode: supplement.supplement_note_code as string,
          amount: supplement.amount as number,
          validFrom: formatDateForForm(supplement.valid_from),
          validUntil: formatDateForForm(supplement.valid_until),
          notes: (supplement.notes as string | null) ?? '',
        })),
      },
      salaryInfo: {
        monthlySalary: details?.salary ? Math.round(details.salary) : '',
        hourlySalary: details?.hourly_salary ? Math.round(details.hourly_salary) : '',
        salaryType: details?.salary_type_id ?? '',
        sections: accountingRows.map((row) => ({
          responsibilityCode: (row.responsibility_code as string | null) ?? '',
          operation: (row.operation as string | null) ?? '',
          activity: (row.activity as string | null) ?? '',
          project: (row.project as string | null) ?? '',
          object: (row.object as string | null) ?? '',
          counterpart: (row.counterpart as string | null) ?? '',
          percentage: row.percentage as number,
          validFrom: formatDateForForm(row.valid_from),
          validTo: formatDateForForm(row.valid_to),
          description: (row.description as string | null) ?? '',
        })),
      },
    };

    return { caseId, caseNumber, statusCode, formData };
  } finally {
    connection.release();
  }
}
