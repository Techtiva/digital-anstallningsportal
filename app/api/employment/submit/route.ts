import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, badRequest, success, applyRateLimit } from '@/lib/api-auth';
import pool from '@/lib/db';
import { canCreateCasesRole } from '@/lib/rbac';
import { submitEmploymentSchema } from '@/lib/schemas/employment';
import { storeCaseUnit } from '@/lib/units';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

/**
 * POST /api/employment/submit
 * Skapar ett nytt anställningsärende från formulärdata
 * Skapar poster i employees, employment_details, accounting_rows, och employment_cases_new
 */
export async function POST(req: NextRequest) {
  const connection = await pool.getConnection();

  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');

    const rateLimitResponse = await applyRateLimit(user.id, 30, 60_000);
    if (rateLimitResponse) return rateLimitResponse;

    if (!canCreateCasesRole(user.role)) {
      return unauthorized('Du har inte behörighet att skapa anställningsärenden');
    }

    const rawBody = await req.json();
    const parsed = submitEmploymentSchema.safeParse(rawBody);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join(', ');
      return badRequest(`Valideringsfel: ${errors}`);
    }
    const { employee, employmentDetails, salaryInfo, recruiter } = parsed.data;

    // Starta transaktion
    await connection.beginTransaction();

    try {
      // 1. Skapa eller hämta arbetstagare
      let employeeId: number;

      // Kontrollera om arbetstagare redan finns
      const [existingEmployees] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM employees WHERE personal_number = ?',
        [employee.personalNumber]
      );

      if (existingEmployees.length > 0) {
        employeeId = existingEmployees[0].id;

        // Uppdatera befintlig arbetstagare
        await connection.execute(
          `UPDATE employees SET
            first_name = ?,
            last_name = ?,
            address = ?,
            postal_code = ?,
            city = ?,
            email = ?,
            phone = ?,
            updated_at = NOW()
          WHERE id = ?`,
          [
            employee.firstName,
            employee.lastName,
            employee.address ?? null,
            employee.postalCode ?? null,
            employee.city ?? null,
            employee.email ?? null,
            employee.phone ?? null,
            employeeId,
          ]
        );
      } else {
        // Skapa ny arbetstagare
        const [employeeResult] = await connection.execute<ResultSetHeader>(
          `INSERT INTO employees (
            personal_number,
            first_name,
            last_name,
            address,
            postal_code,
            city,
            email,
            phone,
            created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            employee.personalNumber,
            employee.firstName,
            employee.lastName,
            employee.address ?? null,
            employee.postalCode ?? null,
            employee.city ?? null,
            employee.email ?? null,
            employee.phone ?? null,
            user.id,
          ]
        );

        employeeId = employeeResult.insertId;
      }

      // 2. Hämta status ID för "Pågående"
      const [statusRows] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM case_statuses WHERE code = 'ONGOING' LIMIT 1"
      );

      if (statusRows.length === 0) {
        throw new Error('Status "Pågående" saknas i databasen');
      }

      const statusId = statusRows[0].id;

      // 3. Generera ärendenummer
      const year = new Date().getFullYear();
      const [maxCaseNumber] = await connection.execute<RowDataPacket[]>(
        `SELECT MAX(CAST(SUBSTRING(case_number, 10) AS UNSIGNED)) as max_num
         FROM employment_cases_new
         WHERE case_number LIKE ?`,
        [`ANS-${year}-%`]
      );

      const nextNumber = (maxCaseNumber[0]?.max_num ?? 0) + 1;
      const caseNumber = `ANS-${year}-${String(nextNumber).padStart(5, '0')}`;

      // 4. Skapa ärendet
      const [caseResult] = await connection.execute<ResultSetHeader>(
        `INSERT INTO employment_cases_new (
          status_id,
          owner,
          created_by,
          case_number,
          notes
        ) VALUES (?, ?, ?, ?, ?)`,
        [statusId, user.id, user.id, caseNumber, employmentDetails.notes ?? null]
      );

      const caseId = caseResult.insertId;

      // 4b. Slå upp position_id från befattningsnamn
      let positionId: number | null = null;
      const jobTitleValue = employmentDetails.jobTitle;
      if (jobTitleValue && jobTitleValue !== '') {
        // Try as name first, then as numeric ID
        const [posRows] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM positions WHERE name = ? AND active = TRUE LIMIT 1',
          [jobTitleValue]
        );
        if (posRows.length > 0) {
          positionId = posRows[0].id;
        } else if (!isNaN(Number(jobTitleValue))) {
          positionId = Number(jobTitleValue);
        }
      }

      // 5. Skapa anställningsdetaljer
      const [employmentDetailsResult] = await connection.execute<ResultSetHeader>(
        `INSERT INTO employment_details (
          case_id,
          employee_id,
          position_id,
          organizational_unit,
          manager_user_id,
          workplace,
          employment_type_id,
          temporary_employment_type_id,
          employment_date,
          last_employment_day,
          employment_percentage,
          working_hours,
          fulltime_standard_id,
          salary,
          salary_type_id,
          leave_salary_option_id,
          collective_agreement_id,
          regulation_id,
          secondary_occupation,
          secondary_occupation_description,
          repeated_temporary_employment,
          responsibility_code,
          created_by,
          hourly_salary,
          criminal_record_required,
          criminal_record_valid_until,
          overtime_exemption,
          work_time_type_code,
          recruitment_path,
          part_time_application,
          adjustment_due_to_sickness_benefit
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          caseId,
          employeeId,
          positionId,
          employmentDetails.department === '' ? null : employmentDetails.department ?? null,
          user.id, // manager_user_id = inloggad användare
          employmentDetails.workplace === '' ? null : employmentDetails.workplace ?? null,
          employmentDetails.employmentType === '' ? null : employmentDetails.employmentType ?? null,
          employmentDetails.limitedEmploymentType === '' ? null : employmentDetails.limitedEmploymentType ?? null,
          employmentDetails.startDate === '' ? null : employmentDetails.startDate ?? null,
          employmentDetails.endDate === '' ? null : employmentDetails.endDate ?? null,
          employmentDetails.employmentPercentage ?? 100,
          employmentDetails.workingHours === '' ? null : employmentDetails.workingHours ?? null,
          employmentDetails.fullTimeStandard === '' ? null : employmentDetails.fullTimeStandard ?? null,
          salaryInfo?.monthlySalary ?? null,
          employmentDetails.salaryType === '' ? null : employmentDetails.salaryType ?? null,
          employmentDetails.holidayType === '' ? null : employmentDetails.holidayType ?? null,
          employmentDetails.collectiveAgreement === '' ? null : employmentDetails.collectiveAgreement ?? null,
          employmentDetails.regulations === '' ? null : employmentDetails.regulations ?? null,
          employmentDetails.secondaryOccupation ?? false,
          employmentDetails.secondaryOccupationDescription === '' ? null : employmentDetails.secondaryOccupationDescription ?? null,
          employmentDetails.repeatedTemporaryEmployment ?? false,
          recruiter?.responsibilityCode === '' ? null : recruiter?.responsibilityCode ?? null,
          user.id,
          salaryInfo?.hourlyWage ?? null,
          employmentDetails.requiresCriminalRecord ? 1 : 0,
          employmentDetails.criminalRecordValidUntil === '' ? null : employmentDetails.criminalRecordValidUntil ?? null,
          employmentDetails.exemptFromOvertimeCompensation ? 1 : 0,
          employmentDetails.workTimeTypeCode === '' ? null : employmentDetails.workTimeTypeCode ?? null,
          employee.recruitmentPath === '' ? null : employee.recruitmentPath ?? null,
          employmentDetails.partTimeApplication ? 1 : 0,
          employmentDetails.adjustmentDueToSicknessBenefit ? 1 : 0,
        ]
      );

      const employmentDetailId = employmentDetailsResult.insertId;

      // 6. Skapa konteringsrader från salaryInfo.sections
      if (
        salaryInfo?.sections &&
        Array.isArray(salaryInfo.sections) &&
        salaryInfo.sections.length > 0
      ) {
        for (let i = 0; i < salaryInfo.sections.length; i++) {
          const section = salaryInfo.sections[i];

          await connection.execute(
            `INSERT INTO accounting_rows (
              case_id,
              responsibility_code,
              operation,
              activity,
              project,
              object,
              counterpart,
              percentage,
              valid_from,
              valid_to,
              description,
              sort_order,
              created_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              caseId,
              section.responsibilityCode ?? recruiter?.responsibilityCode ?? null,
              section.operation ?? null,
              section.activity ?? null,
              section.project === '' ? null : section.project ?? null,
              section.object ?? null,
              section.counterpart ?? null,
              section.percentage ?? 100.0,
              section.validFrom === '' ? null : section.validFrom ?? null,
              section.validTo === '' ? null : section.validTo ?? null,
              section.description ?? null,
              i,
              user.id,
            ]
          );
        }
      } else {
        // Om inga konteringsrader anges, skapa en standard med ansvarskod från rekryterare
        await connection.execute(
          `INSERT INTO accounting_rows (
            case_id,
            responsibility_code,
            percentage,
            sort_order,
            created_by
          ) VALUES (?, ?, 100.00, 0, ?)`,
          [caseId, recruiter?.responsibilityCode ?? null, user.id]
        );
      }

      // 7. Skapa registerutdrag om de finns
      if (
        employee.registerExtracts &&
        Array.isArray(employee.registerExtracts) &&
        employee.registerExtracts.length > 0
      ) {
        for (const extract of employee.registerExtracts) {
          // Hämta extract_type_id från register_extract_types baserat på code
          const [extractTypeRows] = await connection.execute<RowDataPacket[]>(
            'SELECT id FROM register_extract_types WHERE code = ?',
            [extract.extractTypeCode]
          );

          if (extractTypeRows.length > 0) {
            await connection.execute(
              `INSERT INTO employee_register_extracts (
                employee_id,
                employment_detail_id,
                extract_type_id,
                issued_date,
                valid_until,
                notes,
                created_by
              ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [
                employeeId,
                employmentDetailId,
                extractTypeRows[0].id,
                extract.issuedDate === '' ? null : extract.issuedDate ?? null,
                extract.validUntil === '' ? null : extract.validUntil ?? null,
                extract.notes === '' ? null : extract.notes ?? null,
                user.id,
              ]
            );
          }
        }
      }

      // 8. Skapa lönetillägg om de finns
      if (
        employmentDetails.salarySupplements &&
        Array.isArray(employmentDetails.salarySupplements) &&
        employmentDetails.salarySupplements.length > 0
      ) {
        for (const supplement of employmentDetails.salarySupplements) {
          await connection.execute(
            `INSERT INTO salary_supplements (
              employment_detail_id,
              supplement_note_code,
              amount,
              valid_from,
              valid_until,
              notes
            ) VALUES (?, ?, ?, ?, ?, ?)`,
            [
              employmentDetailId,
              supplement.supplementNoteCode === '' ? null : supplement.supplementNoteCode ?? null,
              supplement.amount ? parseFloat(String(supplement.amount)) : null,
              supplement.validFrom === '' ? null : supplement.validFrom ?? null,
              supplement.validUntil === '' ? null : supplement.validUntil ?? null,
              supplement.notes === '' ? null : supplement.notes ?? null,
            ]
          );
        }
      }

      // 9. Logga händelse i case_history
      // OBS: Kräver att case_history foreign key är uppdaterad (kör fix_case_history_foreign_key.sql)
      await connection.execute(
        `INSERT INTO case_history (
          case_id,
          user_id,
          action
        ) VALUES (?, ?, ?)`,
        [caseId, user.id, 'created']
      );

      // 10. Ta bort utkast om det finns
      await connection.execute('DELETE FROM employment_drafts WHERE user_id = ?', [user.id]);

      // Enheten ("1000 - Kommunledning") sparas på ärendet utifrån ansvarskoden
      await storeCaseUnit(connection, caseId);

      // Committa transaktionen
      await connection.commit();

      return success({
        message: 'Anställningsärende skapat',
        caseId,
        caseNumber,
      });
    } catch (error) {
      // Rollback vid fel
      await connection.rollback();
      throw error;
    }
  } catch (error) {
    console.error('Error submitting employment case:', error);
    return serverError('Ett fel uppstod vid skapande av anställningsärende');
  } finally {
    connection.release();
  }
}
