import type { NextRequest } from 'next/server';
import {
  getAuthenticatedUser,
  unauthorized,
  forbidden,
  notFound,
  serverError,
  success,
} from '@/lib/api-auth';
import { caseHasSignatures } from '@/lib/bankid/signing';
import {
  getCaseById,
  loadCaseDetail,
  userHasAccessToCase,
  deleteCase,
  logCaseHistory,
} from '@/lib/db-cases';
import { createNotificationsForUsers, getUsersToNotify } from '@/lib/notifications';
import { hasFullAccess } from '@/lib/rbac';
import { storeCaseUnit } from '@/lib/units';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

/** Tomt eller saknat formulärvärde blir SQL NULL; mysql2 vägrar undefined som parameter */
const orNull = <T,>(value: T | '' | undefined): T | null => (value === '' || value === undefined ? null : value);

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/cases/[id]
 * Hämtar detaljer för ett specifikt ärende med all information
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

    // Hämta ärendet med all detaljerad information
    const detail = await loadCaseDetail(caseId);
    if (!detail) {
      return notFound('Ärendet kunde inte hittas');
    }

    return success(detail);
  } catch (error) {
    console.error('Error fetching case:', error);
    return serverError('Ett fel uppstod vid hämtning av ärende');
  }
}

/**
 * PUT /api/cases/[id]
 * Uppdaterar ett helt ärende med alla detaljer från formuläret
 */
export async function PUT(req: NextRequest, context: RouteContext) {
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
      return forbidden('Du har inte behörighet att uppdatera detta ärende');
    }

    // Signaturerna gäller ärendets innehåll (dokumenthash); ett signerat ärende får inte ändras
    if (await caseHasSignatures(caseId)) {
      return Response.json({ error: 'Ärendet är signerat och kan inte ändras' }, { status: 409 });
    }

    // Hämta befintligt ärende för att logga ändringar
    const existingCase = await getCaseById(caseId);
    if (!existingCase) {
      return notFound('Ärendet kunde inte hittas');
    }

    const body = await req.json();
    const { formData } = body;

    if (!formData) {
      return serverError('Formulärdata saknas');
    }

    const pool = (await import('@/lib/db')).default;
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      // Uppdatera employment_cases_new
      await connection.execute(
        `UPDATE employment_cases_new
         SET updated_at = NOW()
         WHERE id = ?`,
        [caseId]
      );

      // Hantera arbetstagare (employee) om data finns
      let employeeId = null;
      if (formData.employee?.personalNumber) {
        const [existingEmployee] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM employees WHERE personal_number = ? LIMIT 1',
          [formData.employee.personalNumber]
        );

        if (existingEmployee.length > 0) {
          employeeId = existingEmployee[0].id as number;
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
          const [result] = await connection.execute<ResultSetHeader>(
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
          employeeId = result.insertId;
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
          positionId = posRows[0].id as number;
        } else if (!isNaN(Number(jobTitleValue))) {
          positionId = Number(jobTitleValue);
        }
      }

      // Hantera employment_details
      const [existingDetails] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM employment_details WHERE case_id = ? LIMIT 1',
        [caseId]
      );

      let detailsId;

      if (existingDetails.length > 0) {
        detailsId = existingDetails[0].id as number;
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
            orNull(formData.employmentDetails?.employmentType),
            orNull(formData.employmentDetails?.temporaryEmploymentType),
            orNull(formData.employmentDetails?.startDate),
            orNull(formData.employmentDetails?.endDate),
            orNull(formData.employmentDetails?.employmentLevel),
            orNull(formData.employmentDetails?.workplace),
            orNull(formData.employmentDetails?.collectiveAgreement),
            (orNull(formData.employmentDetails?.regulations)) ??
              (orNull(formData.employmentDetails?.regulation)) ??
              null,
            (orNull(formData.employmentDetails?.holidayType)) ??
              (orNull(formData.employmentDetails?.leaveSalaryOption)) ??
              null,
            orNull(formData.employmentDetails?.workingHours),
            (orNull(formData.employmentDetails?.fullTimeStandard)) ??
              (orNull(formData.employmentDetails?.fulltimeStandard)) ??
              null,
            formData.employmentDetails?.secondaryOccupation ?? false,
            orNull(formData.employmentDetails?.secondaryOccupationDescription),
            formData.employmentDetails?.repeatedTemporaryEmployment ?? false,
            formData.employmentDetails?.requiresCriminalRecord === 'true' ||
              formData.employmentDetails?.criminalRecordRequired ||
              false,
            orNull(formData.employmentDetails?.criminalRecordValidUntil),
            formData.employmentDetails?.exemptFromOvertimeCompensation ?? false,
            (orNull(formData.employmentDetails?.workTimeTypeCode)) ??
              (orNull(formData.employmentDetails?.workTimeType)) ??
              null,
            orNull(formData.employee?.recruitmentPath),
            formData.employmentDetails?.partTimeApplication ?? false,
            formData.employmentDetails?.adjustmentDueToSicknessBenefit ?? false,
            formData.recruiter?.responsibilityCode ?? null,
            formData.employmentDetails?.manager ?? null,
            orNull(formData.salaryInfo?.monthlySalary),
            (orNull(formData.employmentDetails?.salaryType)) ?? (orNull(formData.salaryInfo?.salaryType)) ?? null,
            orNull(formData.salaryInfo?.hourlySalary),
            detailsId,
          ]
        );
      }

      // Hantera registerutdrag
      if (
        employeeId &&
        formData.employee?.registerExtracts &&
        formData.employee.registerExtracts.length > 0
      ) {
        await connection.execute('DELETE FROM employee_register_extracts WHERE employee_id = ?', [
          employeeId,
        ]);

        for (const extract of formData.employee.registerExtracts) {
          const [registerIdRows] = await connection.execute<RowDataPacket[]>(
            'SELECT id FROM register_extract_types WHERE code = ? LIMIT 1',
            [extract.extractTypeCode ?? null]
          );
          const registerId = registerIdRows.length > 0 ? (registerIdRows[0].id as number) : null;

          await connection.execute(
            `INSERT INTO employee_register_extracts
             (employee_id, extract_type_id, issued_date, valid_until, notes, employment_detail_id, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
            [
              employeeId,
              registerId,
              extract.issuedDate ?? null,
              extract.validUntil ?? null,
              extract.notes ?? null,
              detailsId,
              user.id,
            ]
          );
        }
      }

      // Hantera lönetillägg
      if (detailsId && formData.employmentDetails?.salarySupplements) {
        await connection.execute('DELETE FROM salary_supplements WHERE employment_detail_id = ?', [
          detailsId,
        ]);

        for (const supplement of formData.employmentDetails.salarySupplements) {
          await connection.execute(
            `INSERT INTO salary_supplements
             (employment_detail_id, supplement_note_code, amount, valid_from, valid_until, notes, created_at)
             VALUES (?, ?, ?, ?, ?, ?, NOW())`,
            [
              detailsId,
              supplement.supplementNoteCode ?? null,
              supplement.amount ?? null,
              supplement.validFrom ?? null,
              supplement.validUntil ?? null,
              supplement.notes ?? null,
            ]
          );
        }
      }

      // Hantera lön & kontering
      if (formData.salaryInfo?.sections && formData.salaryInfo.sections.length > 0) {
        await connection.execute('DELETE FROM accounting_rows WHERE case_id = ?', [caseId]);

        for (let i = 0; i < formData.salaryInfo.sections.length; i++) {
          const section = formData.salaryInfo.sections[i];
          await connection.execute(
            `INSERT INTO accounting_rows
             (case_id, responsibility_code, operation, activity, project, object, counterpart,
              percentage, valid_from, valid_to, description, sort_order, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              caseId,
              section.responsibilityCode ?? null,
              section.operation ?? null,
              section.activity ?? null,
              orNull(section.project),
              section.object ?? null,
              section.counterpart ?? null,
              section.percentage ?? 100,
              orNull(section.validFrom),
              orNull(section.validTo),
              section.description ?? null,
              i,
              user.id,
            ]
          );
        }
      }

      // Logga uppdatering direkt i denna connection för att undvika deadlock
      await connection.execute(
        `INSERT INTO case_history (case_id, user_id, action, field_name, old_value, new_value, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [caseId, user.id, 'updated', null, null, null, 'Ärende uppdaterat']
      );

      // Enheten ("1000 - Kommunledning") sparas på ärendet utifrån ansvarskoden
      await storeCaseUnit(connection, caseId);

      await connection.commit();

      // Skapa notifikation
      const { createNotification } = await import('@/lib/notifications');
      try {
        const caseData = await getCaseById(caseId);
        await createNotification({
          userId: user.id,
          caseId: parseInt(caseId),
          type: 'CASE_UPDATED',
          title: 'Ärende uppdaterat',
          message: `Ärende ${caseData?.id} har uppdaterats`,
        });
      } catch (notificationError) {
        console.error('Failed to create notification:', notificationError);
      }

      return success({
        message: 'Ärende uppdaterat',
        caseId,
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Error updating case:', error);
    return serverError('Ett fel uppstod vid uppdatering av ärende');
  }
}

/**
 * DELETE /api/cases/[id]
 * Tar bort ett ärende
 * Endast skaparen, SystemAdmin eller HR kan ta bort
 */
export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const { id: caseId } = await context.params;

    // Autentisering
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return unauthorized('Du måste vara inloggad');
    }

    // Hämta ärendet
    const employmentCase = await getCaseById(caseId);
    if (!employmentCase) {
      return notFound('Ärendet kunde inte hittas');
    }

    // Kontrollera att användaren är skaparen, SystemAdmin eller HR
    const isCreator = employmentCase.created_by === user.id;
    const isAdmin = hasFullAccess(user.role);

    if (!isCreator && !isAdmin) {
      return forbidden('Endast skaparen, SystemAdmin eller HR kan ta bort ärenden');
    }

    // Endast ärenden med status "Klar" kan INTE tas bort
    if (employmentCase.status === 'Klar') {
      return forbidden('Avslutade ärenden kan inte tas bort');
    }

    // Logga borttagning först (innan ärendet tas bort)
    await logCaseHistory(
      caseId,
      user.id,
      'deleted',
      undefined,
      undefined,
      undefined,
      'Ärende borttaget'
    );

    // Ta bort ärendet
    await deleteCase(caseId);

    // Create notifications for relevant users
    try {
      const userIds = await getUsersToNotify(parseInt(caseId), user.id);
      await createNotificationsForUsers(userIds, {
        caseId: parseInt(caseId),
        type: 'CASE_DELETED',
        title: 'Ärende borttaget',
        message: `Ärende ${employmentCase.id} har tagits bort av ${user.name}`,
      });
    } catch (notificationError) {
      console.error('Failed to create notification:', notificationError);
    }

    return success({ message: 'Ärende borttaget' });
  } catch (error) {
    console.error('Error deleting case:', error);
    return serverError('Ett fel uppstod vid borttagning av ärende');
  }
}
