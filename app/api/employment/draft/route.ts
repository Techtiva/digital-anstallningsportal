import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { createNotification } from '@/lib/notifications';
import { storeCaseUnit } from '@/lib/units';
import type { SaveDraftRequest } from '@/types/employment-new';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

/**
 * Helper function to format date for MySQL
 * Converts ISO date string to YYYY-MM-DD format
 */
function formatDateForMySQL(dateString: string | null | undefined): string | null {
  if (!dateString) return null;
  try {
    const date = new Date(dateString);
    return date.toISOString().split('T')[0];
  } catch {
    return null;
  }
}

/**
 * POST /api/employment/draft
 * Sparar eller uppdaterar ett utkast som ett riktigt ärende i databasen
 */
export async function POST(req: NextRequest) {
  const connection = await pool.getConnection();

  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad');
    }

    const body = (await req.json()) as SaveDraftRequest;
    const { draftId, formData } = body;

    if (!formData) {
      return serverError('Formulärdata saknas');
    }

    // Hämta status "Utkast"
    const [statusRows] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM case_statuses WHERE code = 'DRAFT' LIMIT 1"
    );

    if (statusRows.length === 0) {
      return serverError('Status "Utkast" kunde inte hittas');
    }

    const draftStatusId = statusRows[0].id;

    await connection.beginTransaction();

    try {
      let caseId = draftId;
      let caseNumber = null;

      // Om det inte finns ett befintligt utkast, skapa ett nytt ärende
      if (!caseId) {
        // Generera nytt ärende-nummer
        const year = new Date().getFullYear();
        const prefix = `ANS-${year}-`;

        const [existingCases] = await connection.execute<RowDataPacket[]>(
          'SELECT case_number FROM employment_cases_new WHERE case_number LIKE ? ORDER BY case_number DESC LIMIT 1',
          [`${prefix}%`]
        );

        let nextNumber = 1;
        if (existingCases.length > 0) {
          const lastCaseNumber = existingCases[0].case_number;
          const lastNumber = parseInt(lastCaseNumber.split('-')[2]);
          nextNumber = lastNumber + 1;
        }

        caseNumber = `${prefix}${nextNumber.toString().padStart(5, '0')}`;

        // Skapa nytt ärende med status "Utkast"
        const [result] = await connection.execute(
          `INSERT INTO employment_cases_new (case_number, status_id, owner, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, NOW(), NOW())`,
          [caseNumber, draftStatusId, user.id, user.id]
        );
        caseId = (result as ResultSetHeader).insertId;
      } else {
        // Uppdatera befintligt ärende
        await connection.execute(
          `UPDATE employment_cases_new
           SET updated_at = NOW()
           WHERE id = ? AND status_id = ?`,
          [caseId, draftStatusId]
        );

        // Hämta case_number för befintligt ärende
        const [caseRows] = await connection.execute<RowDataPacket[]>(
          'SELECT case_number FROM employment_cases_new WHERE id = ?',
          [caseId]
        );
        if (caseRows.length > 0) {
          caseNumber = caseRows[0].case_number;
        }
      }

      // Hantera arbetstagare (employee) om data finns
      let employeeId = null;
      if (formData.employee?.personalNumber) {
        const [existingEmployee] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM employees WHERE personal_number = ? LIMIT 1',
          [formData.employee.personalNumber]
        );

        if (existingEmployee.length > 0) {
          employeeId = existingEmployee[0].id;
          // Uppdatera befintlig arbetstagare
          await connection.execute(
            `UPDATE employees
             SET first_name = ?, last_name = ?, email = ?, phone = ?,
                 address = ?, postal_code = ?, city = ?, updated_at = NOW()
             WHERE id = ?`,
            [
              formData.employee.firstName ?? null,
              formData.employee.lastName ?? null,
              formData.employee.email ?? null,
              formData.employee.phone ?? null,
              formData.employee.address ?? null,
              formData.employee.postalCode ?? null,
              formData.employee.city ?? null,
              employeeId,
            ]
          );
        } else {
          // Skapa ny arbetstagare
          const [result] = await connection.execute(
            `INSERT INTO employees (personal_number, first_name, last_name, email, phone,
                                    address, postal_code, city, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
            [
              formData.employee.personalNumber,
              formData.employee.firstName ?? null,
              formData.employee.lastName ?? null,
              formData.employee.email ?? null,
              formData.employee.phone ?? null,
              formData.employee.address ?? null,
              formData.employee.postalCode ?? null,
              formData.employee.city ?? null,
            ]
          );
          employeeId = (result as ResultSetHeader).insertId;
        }
      }

      // Slå upp position_id från befattningsnamn
      let positionId: number | null = null;
      const jobTitleValue = formData.employmentDetails?.jobTitle ?? formData.employmentDetails?.position ?? null;
      if (jobTitleValue && jobTitleValue !== '') {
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

      // Hantera employment_details - skapa även om det inte finns employee än (för att spara recruiter responsibility_code)
      const [existingDetails] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM employment_details WHERE case_id = ? LIMIT 1',
        [caseId]
      );

      let detailsId;

      if (existingDetails.length > 0) {
        detailsId = existingDetails[0].id;
        // Uppdatera befintlig employment_details
        await connection.execute(
          `UPDATE employment_details
           SET employee_id = ?, position_id = ?, employment_type_id = ?,
               temporary_employment_type_id = ?, employment_date = ?, last_employment_day = ?,
               employment_percentage = ?, workplace = ?, collective_agreement_id = ?,
               regulation_id = ?, leave_salary_option_id = ?,
               working_hours = ?, fulltime_standard_id = ?, secondary_occupation = ?,
               secondary_occupation_description = ?, repeated_temporary_employment = ?,
               criminal_record_required = ?, criminal_record_valid_until = ?,
               overtime_exemption = ?, work_time_type_code = ?, recruitment_path = ?,
               part_time_application = ?, adjustment_due_to_sickness_benefit = ?,
               responsibility_code = ?, manager_user_id = ?, salary = ?, salary_type_id = ?, hourly_salary = ?,
               updated_at = NOW()
           WHERE id = ?`,
          [
            employeeId,
            positionId,
            formData.employmentDetails?.employmentType === '' ? null : formData.employmentDetails?.employmentType ?? null,
            formData.employmentDetails?.temporaryEmploymentType === '' ? null : formData.employmentDetails?.temporaryEmploymentType ?? null,
            formData.employmentDetails?.startDate === '' ? null : formData.employmentDetails?.startDate ?? null,
            formData.employmentDetails?.endDate === '' ? null : formData.employmentDetails?.endDate ?? null,
            formData.employmentDetails?.employmentLevel ?? null,
            formData.employmentDetails?.workplace === '' ? null : formData.employmentDetails?.workplace ?? null,
            formData.employmentDetails?.collectiveAgreement === '' ? null : formData.employmentDetails?.collectiveAgreement ?? null,
            formData.employmentDetails?.regulations === '' ? null : formData.employmentDetails?.regulations ??
              formData.employmentDetails?.regulation ??
              null,
            formData.employmentDetails?.holidayType === '' ? null : formData.employmentDetails?.holidayType ??
              formData.employmentDetails?.leaveSalaryOption ??
              null,
            formData.employmentDetails?.workingHours === '' ? null : formData.employmentDetails?.workingHours ?? null,
            formData.employmentDetails?.fullTimeStandard === '' ? null : formData.employmentDetails?.fullTimeStandard ??
              formData.employmentDetails?.fulltimeStandard ??
              null,
            formData.employmentDetails?.secondaryOccupation ?? false,
            formData.employmentDetails?.secondaryOccupationDescription === '' ? null : formData.employmentDetails?.secondaryOccupationDescription ?? null,
            formData.employmentDetails?.repeatedTemporaryEmployment ?? false,
            formData.employmentDetails?.requiresCriminalRecord ||
              formData.employmentDetails?.criminalRecordRequired ||
              false,
            formData.employmentDetails?.criminalRecordValidUntil === '' ? null : formData.employmentDetails?.criminalRecordValidUntil ?? null,
            formData.employmentDetails?.exemptFromOvertimeCompensation ?? false,
            formData.employmentDetails?.workTimeTypeCode === '' ? null : formData.employmentDetails?.workTimeTypeCode ??
              formData.employmentDetails?.workTimeType ??
              null,
            formData.employee?.recruitmentPath === '' ? null : formData.employee?.recruitmentPath ?? null,
            formData.employmentDetails?.partTimeApplication ?? false,
            formData.employmentDetails?.adjustmentDueToSicknessBenefit ?? false,
            formData.recruiter?.responsibilityCode === '' ? null : formData.recruiter?.responsibilityCode ?? null,
            formData.employmentDetails?.manager === '' ? null : formData.employmentDetails?.manager ?? null,
            formData.salaryInfo?.monthlySalary ?? null,
            formData.employmentDetails?.salaryType === '' ? null : formData.employmentDetails?.salaryType ?? formData.salaryInfo?.salaryType ?? null,
            formData.salaryInfo?.hourlySalary ?? null,
            detailsId,
          ]
        );
      } else {
        // Skapa ny employment_details
        const [detailsResult] = await connection.execute(
          `INSERT INTO employment_details
           (case_id, employee_id, position_id, employment_type_id, temporary_employment_type_id,
            employment_date, last_employment_day, employment_percentage, workplace, collective_agreement_id,
            regulation_id, leave_salary_option_id, working_hours,
            fulltime_standard_id, secondary_occupation, secondary_occupation_description,
            repeated_temporary_employment, criminal_record_required, criminal_record_valid_until,
            overtime_exemption, work_time_type_code, recruitment_path, part_time_application,
            adjustment_due_to_sickness_benefit, responsibility_code, manager_user_id, salary, salary_type_id, hourly_salary,
            created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
          [
            caseId,
            employeeId,
            positionId,
            formData.employmentDetails?.employmentType === '' ? null : formData.employmentDetails?.employmentType ?? null,
            formData.employmentDetails?.temporaryEmploymentType === '' ? null : formData.employmentDetails?.temporaryEmploymentType ?? null,
            formData.employmentDetails?.startDate === '' ? null : formData.employmentDetails?.startDate ?? null,
            formData.employmentDetails?.endDate === '' ? null : formData.employmentDetails?.endDate ?? null,
            formData.employmentDetails?.employmentLevel ?? null,
            formData.employmentDetails?.workplace === '' ? null : formData.employmentDetails?.workplace ?? null,
            formData.employmentDetails?.collectiveAgreement === '' ? null : formData.employmentDetails?.collectiveAgreement ?? null,
            formData.employmentDetails?.regulations === '' ? null : formData.employmentDetails?.regulations ??
              formData.employmentDetails?.regulation ??
              null,
            formData.employmentDetails?.holidayType === '' ? null : formData.employmentDetails?.holidayType ??
              formData.employmentDetails?.leaveSalaryOption ??
              null,
            formData.employmentDetails?.workingHours === '' ? null : formData.employmentDetails?.workingHours ?? null,
            formData.employmentDetails?.fullTimeStandard === '' ? null : formData.employmentDetails?.fullTimeStandard ??
              formData.employmentDetails?.fulltimeStandard ??
              null,
            formData.employmentDetails?.secondaryOccupation ?? false,
            formData.employmentDetails?.secondaryOccupationDescription === '' ? null : formData.employmentDetails?.secondaryOccupationDescription ?? null,
            formData.employmentDetails?.repeatedTemporaryEmployment ?? false,
            formData.employmentDetails?.requiresCriminalRecord ||
              formData.employmentDetails?.criminalRecordRequired ||
              false,
            formData.employmentDetails?.criminalRecordValidUntil === '' ? null : formData.employmentDetails?.criminalRecordValidUntil ?? null,
            formData.employmentDetails?.exemptFromOvertimeCompensation ?? false,
            formData.employmentDetails?.workTimeTypeCode === '' ? null : formData.employmentDetails?.workTimeTypeCode ??
              formData.employmentDetails?.workTimeType ??
              null,
            formData.employee?.recruitmentPath === '' ? null : formData.employee?.recruitmentPath ?? null,
            formData.employmentDetails?.partTimeApplication ?? false,
            formData.employmentDetails?.adjustmentDueToSicknessBenefit ?? false,
            formData.recruiter?.responsibilityCode === '' ? null : formData.recruiter?.responsibilityCode ?? null,
            formData.employmentDetails?.manager === '' ? null : formData.employmentDetails?.manager ?? null,
            formData.salaryInfo?.monthlySalary ?? null,
            formData.employmentDetails?.salaryType === '' ? null : formData.employmentDetails?.salaryType ?? formData.salaryInfo?.salaryType ?? null,
            formData.salaryInfo?.hourlySalary ?? null,
            user.id,
          ]
        );

        detailsId = (detailsResult as ResultSetHeader).insertId;
      }

      // Hantera registerutdrag (måste ske efter employment_details skapats)
      if (
        employeeId &&
        formData.employee?.registerExtracts &&
        formData.employee.registerExtracts.length > 0
      ) {
        // Ta bort gamla registerutdrag för detta employee
        await connection.execute('DELETE FROM employee_register_extracts WHERE employee_id = ?', [
          employeeId,
        ]);

        // Lägg till nya registerutdrag
        for (const extract of formData.employee.registerExtracts) {
          const [registerIdRows] = await connection.execute<RowDataPacket[]>(
            'SELECT id FROM register_extract_types WHERE code = ? LIMIT 1',
            [extract.extractTypeCode]
          );
          const registerId = registerIdRows.length > 0 ? registerIdRows[0].id : null;

          await connection.execute(
            `INSERT INTO employee_register_extracts
             (employee_id, extract_type_id, issued_date, valid_until, notes, employment_detail_id, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
            [
              employeeId,
              registerId,
              extract.issuedDate === '' ? null : formatDateForMySQL(extract.issuedDate),
              extract.validUntil === '' ? null : formatDateForMySQL(extract.validUntil),
              extract.notes === '' ? null : extract.notes ?? null,
              detailsId,
              user.id,
            ]
          );
        }
      }

      // Hantera lönetillägg
      if (formData.employmentDetails?.salarySupplements) {
        // Ta bort gamla lönetillägg
        await connection.execute('DELETE FROM salary_supplements WHERE employment_detail_id = ?', [
          detailsId,
        ]);

        // Lägg till nya lönetillägg
        for (const supplement of formData.employmentDetails.salarySupplements) {
          await connection.execute(
            `INSERT INTO salary_supplements
             (employment_detail_id, supplement_note_code, amount, valid_from, valid_until, notes, created_at)
             VALUES (?, ?, ?, ?, ?, ?, NOW())`,
            [
              detailsId,
              supplement.supplementNoteCode === '' ? null : supplement.supplementNoteCode ?? null,
              supplement.amount === '' ? null : supplement.amount ?? null,
              supplement.validFrom === '' ? null : supplement.validFrom ?? null,
              supplement.validUntil === '' ? null : supplement.validUntil ?? null,
              supplement.notes === '' ? null : supplement.notes ?? null,
            ]
          );
        }
      }

      // Hantera lön & kontering (accounting rows)
      if (formData.salaryInfo?.sections && formData.salaryInfo.sections.length > 0) {
        // Ta bort gamla konteringsrader
        await connection.execute('DELETE FROM accounting_rows WHERE case_id = ?', [caseId]);

        // Lägg till nya konteringsrader
        for (let i = 0; i < formData.salaryInfo.sections.length; i++) {
          const section = formData.salaryInfo.sections[i];
          await connection.execute(
            `INSERT INTO accounting_rows
             (case_id, responsibility_code, operation, activity, project, object, counterpart,
              percentage, valid_from, valid_to, description, sort_order, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              caseId,
              section.responsibilityCode === '' ? null : section.responsibilityCode ?? null,
              section.operation === '' ? null : section.operation ?? null,
              section.activity === '' ? null : section.activity ?? null,
              section.project === '' ? null : section.project ?? null,
              section.object === '' ? null : section.object ?? null,
              section.counterpart === '' ? null : section.counterpart ?? null,
              section.percentage ?? 100,
              section.validFrom === '' ? null : section.validFrom ?? null,
              section.validTo === '' ? null : section.validTo ?? null,
              section.description === '' ? null : section.description ?? null,
              i,
              user.id,
            ]
          );
        }
      }

      // Enheten ("1000 - Kommunledning") sparas på ärendet utifrån ansvarskoden
      if (caseId) await storeCaseUnit(connection, caseId);

      await connection.commit();

      // Create notification for the user
      try {
        const isNewDraft = !draftId;
        await createNotification({
          userId: user.id,
          caseId: caseId,
          type: isNewDraft ? 'CASE_CREATED' : 'CASE_UPDATED',
          title: isNewDraft ? 'Nytt ärendeutkast skapat' : 'Ärendeutkast uppdaterat',
          message: isNewDraft
            ? `Ärendeutkast ${caseNumber} har skapats`
            : `Ärendeutkast ${caseNumber} har uppdaterats`,
        });
      } catch (notificationError) {
        // Don't fail the entire request if notification creation fails
        console.error('Failed to create notification:', notificationError);
      }

      return success({
        message: 'Utkast sparat',
        caseId,
        caseNumber,
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    }
  } catch (error) {
    console.error('Error saving draft:', error);
    return serverError('Ett fel uppstod vid sparning av utkast');
  } finally {
    connection.release();
  }
}
