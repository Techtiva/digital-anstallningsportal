import type { NextRequest } from 'next/server';
import { getAuthenticatedUser, unauthorized, serverError, success } from '@/lib/api-auth';
import pool from '@/lib/db';
import { withCache } from '@/lib/cache';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * GET /api/reference/all
 * Returns all static reference data in a single request.
 * Replaces 10 individual reference fetches on form load.
 * User-specific data (responsibilityCodes) requires separate fetch.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return unauthorized('Du måste vara inloggad');

    // Static reference data is shared across all users — cache with a single key
    const staticData = await withCache('ref:all:static', async () => {
      const [
        positions,
        employmentTypes,
        regulations,
        collectiveAgreements,
        salaryTypes,
        fulltimeStandards,
        leaveSalaryOptions,
        temporaryEmploymentTypes,
        workTimeTypes,
        recruitmentChannels,
        salaryChangeReasons,
        salarySupplementNotes,
        registerExtractTypes,
        employmentSubtypes,
      ] = await Promise.all([
        pool.execute<RowDataPacket[]>(
          'SELECT id, name, position_code, aid_code, description, qualifications FROM positions WHERE active = TRUE ORDER BY name'
        ),
        pool.execute<RowDataPacket[]>(
          'SELECT id, name, code, description FROM case_employment_forms WHERE active = TRUE ORDER BY name'
        ),
        pool.execute<RowDataPacket[]>(
          'SELECT id, name, code, description FROM regulations WHERE active = TRUE ORDER BY name'
        ),
        pool.execute<RowDataPacket[]>(
          'SELECT id, name, code, description FROM collective_agreements WHERE active = TRUE ORDER BY name'
        ),
        pool.execute<RowDataPacket[]>(
          'SELECT id, name, code, description FROM salary_types WHERE active = TRUE ORDER BY name'
        ),
        pool.execute<RowDataPacket[]>(
          'SELECT id, name, code, hours_per_week, description FROM fulltime_standards WHERE active = TRUE ORDER BY name'
        ),
        pool.execute<RowDataPacket[]>(
          'SELECT id, name, code, description FROM leave_salary_options WHERE active = TRUE ORDER BY name'
        ),
        pool.execute<RowDataPacket[]>(
          'SELECT id, name, code, description FROM temporary_employment_types WHERE active = TRUE ORDER BY name'
        ),
        pool.execute<RowDataPacket[]>(
          'SELECT id, code, name, description FROM work_time_types WHERE active = TRUE ORDER BY name'
        ),
        pool.execute<RowDataPacket[]>(
          'SELECT id, name, code, description FROM recruitment_channels WHERE active = TRUE ORDER BY name'
        ),
        pool.execute<RowDataPacket[]>(
          'SELECT id, code, name, description FROM salary_change_reasons WHERE active = TRUE ORDER BY name'
        ),
        pool.execute<RowDataPacket[]>(
          'SELECT id, code, name, description FROM salary_supplement_notes WHERE active = TRUE ORDER BY name'
        ),
        pool.execute<RowDataPacket[]>(
          'SELECT id, code, name, description FROM register_extract_types WHERE active = TRUE ORDER BY name'
        ),
        pool.execute<RowDataPacket[]>(
          'SELECT id, employment_form_code, code, name, description FROM employment_subtypes WHERE active = TRUE ORDER BY name'
        ),
      ]);

      return {
        positions: positions[0].map((r) => ({
          id: r.id, name: r.name, positionCode: r.position_code,
          aidCode: r.aid_code, description: r.description, qualifications: r.qualifications,
        })),
        employmentTypes: employmentTypes[0].map((r) => ({ id: r.id, name: r.name, code: r.code, description: r.description })),
        regulations: regulations[0].map((r) => ({ id: r.id, name: r.name, code: r.code, description: r.description })),
        collectiveAgreements: collectiveAgreements[0].map((r) => ({ id: r.id, name: r.name, code: r.code, description: r.description })),
        salaryTypes: salaryTypes[0].map((r) => ({ id: r.id, name: r.name, code: r.code, description: r.description })),
        fulltimeStandards: fulltimeStandards[0].map((r) => ({ id: r.id, name: r.name, code: r.code, hoursPerWeek: r.hours_per_week, description: r.description })),
        leaveSalaryOptions: leaveSalaryOptions[0].map((r) => ({ id: r.id, name: r.name, code: r.code, description: r.description })),
        temporaryEmploymentTypes: temporaryEmploymentTypes[0].map((r) => ({ id: r.id, name: r.name, code: r.code, description: r.description })),
        workTimeTypes: workTimeTypes[0],
        recruitmentChannels: recruitmentChannels[0].map((r) => ({ id: r.id, name: r.name, code: r.code, description: r.description })),
        salaryChangeReasons: salaryChangeReasons[0],
        salarySupplementNotes: salarySupplementNotes[0],
        registerExtractTypes: registerExtractTypes[0],
        employmentSubtypes: employmentSubtypes[0],
      };
    });

    // User-specific responsibility codes (not cacheable globally — cached per user by individual endpoint)
    const [rcRows] = await pool.execute<RowDataPacket[]>(
      `SELECT id, responsibility_code as code, description
       FROM responsibility_codes WHERE user_id = ? AND active = TRUE ORDER BY responsibility_code`,
      [user.id]
    );

    return success({
      ...staticData,
      responsibilityCodes: rcRows.map((r) => ({
        id: r.id,
        code: r.code,
        description: r.description,
        displayName: r.code + (r.description ? ` - ${r.description}` : ''),
      })),
    });
  } catch (error) {
    console.error('Error fetching all reference data:', error);
    return serverError('Ett fel uppstod vid hämtning av referensdata');
  }
}

