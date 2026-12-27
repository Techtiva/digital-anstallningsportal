import type { ApiEmploymentCase, CaseHistoryEntry, CaseDelegation } from '@/types/cases';
import pool from './db';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

// Re-export types for backward compatibility
export type { ApiEmploymentCase as EmploymentCase, CaseHistoryEntry, CaseDelegation };

// Local type alias for use within this module
type EmploymentCase = ApiEmploymentCase;

/**
 * Hämtar alla ärenden som användaren har tillgång till
 * RBAC: SystemAdmin och HR ser alla, Chef/Admin ser sina egna + delegerade
 */
export async function getCasesByUserId(
  userId: string,
  isSystemAdmin: boolean,
  filters?: {
    status?: string;
    search?: string;
  }
): Promise<EmploymentCase[]> {
  let query = `
    SELECT
      ec.id as id,
      ec.created_by,
      cs.name as status,
      ec.created_at,
      ec.updated_at,
      CONCAT(e.first_name, ' ', e.last_name) as employee_name,
      e.personal_number as employee_personal_number,
      p.name as employment_title,
      COALESCE(ed.organizational_unit, ed.responsibility_code) as department,
      creator.name as creator_name
    FROM employment_cases_new ec
    LEFT JOIN case_statuses cs ON ec.status_id = cs.id
    LEFT JOIN employment_details ed ON ed.case_id = ec.id
    LEFT JOIN employees e ON e.id = ed.employee_id
    LEFT JOIN positions p ON p.id = ed.position_id
    LEFT JOIN users creator ON creator.id = ec.created_by
    WHERE 1=1
  `;

  const params: (string | number)[] = [];

  // RBAC: SystemAdmin och HR ser alla, andra ser bara sina egna eller delegerade
  if (!isSystemAdmin) {
    query += ` AND (ec.created_by = ? OR ec.owner = ? OR ec.second_manager_user_id = ? OR ed.manager_user_id = ?)`;
    params.push(userId, userId, userId, userId);
  }

  // Filtrera på status
  if (filters?.status) {
    query += ` AND cs.name = ?`;
    params.push(filters.status);
  }

  // Sök på case_number
  if (filters?.search) {
    query += ` AND ec.id LIKE ?`;
    const searchTerm = `%${filters.search}%`;
    params.push(searchTerm);
  }

  query += ` ORDER BY ec.created_at DESC`;

  const [rows] = await pool.execute<RowDataPacket[]>(query, params);
  return rows as EmploymentCase[];
}

/**
 * Hämtar ett specifikt ärende (lightweight för listvy)
 */
export async function getCaseById(caseId: string): Promise<EmploymentCase | null> {
  const query = `
    SELECT
      ec.id as id,
      ec.created_by,
      cs.name as status,
      ec.created_at,
      ec.updated_at,
      CONCAT(e.first_name, ' ', e.last_name) as employee_name,
      e.personal_number as employee_personal_number,
      p.name as employment_title
    FROM employment_cases_new ec
    LEFT JOIN case_statuses cs ON ec.status_id = cs.id
    LEFT JOIN employment_details ed ON ed.case_id = ec.id
    LEFT JOIN employees e ON e.id = ed.employee_id
    LEFT JOIN positions p ON p.id = ed.position_id
    WHERE ec.id = ?
  `;

  const [rows] = await pool.execute<RowDataPacket[]>(query, [caseId]);
  return rows.length > 0 ? (rows[0] as EmploymentCase) : null;
}

/**
 * Hämtar ett specifikt ärende med all detaljerad information (för detaljvy)
 */
export async function getCaseByIdDetailed(caseId: string): Promise<EmploymentCase | null> {
  const query = `
    SELECT
      ec.id as id,
      ec.created_by,
      cs.name as status,
      ec.created_at,
      ec.updated_at,
      ed.id as employment_detail_id,
      e.id as employee_id,
      CONCAT(e.first_name, ' ', e.last_name) as employee_name,
      e.personal_number as employee_personal_number,
      e.email as employee_email,
      e.phone as employee_phone,
      e.address as employee_address,
      p.name as employment_title,
      cef.name as employment_type,
      tet.name as employment_subtype,
      ed.employment_date as start_date,
      ed.last_employment_day as end_date,
      ed.employment_percentage as work_percentage,
      ed.workplace,
      ed.organizational_unit as department,
      st.name as salary_type,
      ed.salary as salary_amount,
      ca.name as collective_agreement,
      manager.name as recruiter_name,
      manager.email as recruiter_email,
      manager.phone as recruiter_phone,
      ed.responsibility_code as responsibility_code,
      -- Enheten sparas på ärendet ("1000 - Kommunledning"); äldre ärenden utan värde visar koden
      COALESCE(ed.organizational_unit, ed.responsibility_code) as responsibility_department,
      creator.name as creator_name,
      ed.hourly_salary as hourly_salary,
      (SELECT COUNT(*) FROM accounting_rows ar WHERE ar.case_id = ec.id) as accounting_rows_count,
      reg.name as regulation_name,
      lso.name as leave_salary_option_name,
      ed.working_hours,
      fts.name as fulltime_standard_name,
      ed.secondary_occupation,
      ed.secondary_occupation_description,
      ed.repeated_temporary_employment,
      ed.criminal_record_required,
      ed.criminal_record_valid_until,
      ed.overtime_exemption,
      ed.work_time_type_code,
      wtt.name as work_time_type_name,
      ed.recruitment_path,
      ed.part_time_application,
      ed.adjustment_due_to_sickness_benefit
    FROM employment_cases_new ec
    LEFT JOIN case_statuses cs ON ec.status_id = cs.id
    LEFT JOIN employment_details ed ON ed.case_id = ec.id
    LEFT JOIN employees e ON e.id = ed.employee_id
    LEFT JOIN positions p ON p.id = ed.position_id
    LEFT JOIN case_employment_forms cef ON cef.id = ed.employment_type_id
    LEFT JOIN temporary_employment_types tet ON tet.id = ed.temporary_employment_type_id
    LEFT JOIN salary_types st ON st.id = ed.salary_type_id
    LEFT JOIN collective_agreements ca ON ca.id = ed.collective_agreement_id
    LEFT JOIN users creator ON creator.id = ec.created_by
    LEFT JOIN users manager ON manager.id = ed.manager_user_id
    LEFT JOIN regulations reg ON reg.id = ed.regulation_id
    LEFT JOIN leave_salary_options lso ON lso.id = ed.leave_salary_option_id
    LEFT JOIN fulltime_standards fts ON fts.id = ed.fulltime_standard_id
    LEFT JOIN work_time_types wtt ON wtt.code = ed.work_time_type_code
    WHERE ec.id = ?
  `;

  const [rows] = await pool.execute<RowDataPacket[]>(query, [caseId]);
  return rows.length > 0 ? (rows[0] as EmploymentCase) : null;
}

/**
 * Kontrollerar om användaren har åtkomst till ett ärende
 */
export async function userHasAccessToCase(
  caseId: string,
  userId: string,
  isSystemAdmin: boolean
): Promise<boolean> {
  if (isSystemAdmin) return true;

  // Skapare, delegerad ägare, utsedd chef och andra chef (som ska kunna signera)
  const query = `
    SELECT COUNT(*) as count
    FROM employment_cases_new ec
    LEFT JOIN employment_details ed ON ed.case_id = ec.id
    WHERE ec.id = ?
      AND (ec.created_by = ? OR ec.owner = ? OR ec.second_manager_user_id = ? OR ed.manager_user_id = ?)
  `;

  const [rows] = await pool.execute<RowDataPacket[]>(query, [caseId, userId, userId, userId, userId]);
  return (rows[0].count as number) > 0;
}

/**
 * Skapar ett nytt ärende
 */
export async function createCase(data: Partial<EmploymentCase>): Promise<string> {
  const query = `
    INSERT INTO employment_cases_new (
      id, created_by, status_id,
      employee_name, employee_personal_number, employee_email, employee_phone, employee_address,
      employment_title, employment_type, employment_subtype, start_date, end_date,
      work_percentage, workplace, department,
      salary_type, salary_amount, collective_agreement,
      recruiter_name, recruiter_email, recruiter_phone, responsibility_code, manager_user_id
    ) VALUES (?, ?, (SELECT id FROM case_statuses WHERE code = 'ONGOING'), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const params = [
    data.id,
    data.created_by,
    data.employee_name,
    data.employee_personal_number,
    data.employee_email,
    data.employee_phone,
    data.employee_address,
    data.employment_title,
    data.employment_type,
    data.employment_subtype,
    data.start_date,
    data.end_date,
    data.work_percentage,
    data.workplace,
    data.department,
    data.salary_type,
    data.salary_amount,
    data.collective_agreement,
    data.recruiter_name,
    data.recruiter_email,
    data.recruiter_phone,
    data.responsibility_code,
    data.manager_userid,
  ];

  await pool.execute(query, params as (string | number | null)[]);
  return data.id!;
}

/**
 * Uppdaterar ett ärende
 */
export async function updateCase(caseId: string, data: Partial<EmploymentCase>): Promise<void> {
  const fields: string[] = [];
  const values: (string | number | boolean | null)[] = [];

  // Bygg dynamisk UPDATE query baserat på vilka fält som finns
  const updateableFields: (keyof EmploymentCase)[] = [
    'status',
    'employee_name',
    'employee_personal_number',
    'employee_email',
    'employee_phone',
    'employee_address',
    'employment_title',
    'employment_type',
    'employment_subtype',
    'start_date',
    'end_date',
    'work_percentage',
    'workplace',
    'department',
    'salary_type',
    'salary_amount',
    'collective_agreement',
    'recruiter_name',
    'recruiter_email',
    'recruiter_phone',
    'responsibility_code',
    'assigned_to',
  ];

  for (const field of updateableFields) {
    if (data[field] !== undefined) {
      fields.push(`${field} = ?`);
      values.push(data[field] as string | number | boolean | null);
    }
  }

  if (fields.length === 0) return;

  values.push(caseId);
  const query = `UPDATE employment_cases_new SET ${fields.join(', ')} WHERE id = ?`;

  await pool.execute(query, values);
}

/**
 * Tar bort ett ärende (soft delete genom att ändra status)
 */
export async function deleteCase(caseId: string): Promise<void> {
  const query = `DELETE FROM employment_cases_new WHERE id = ?`;
  await pool.execute(query, [caseId]);
}

/**
 * Delegerar ett ärende till en annan användare
 */
export async function delegateCase(
  caseId: string,
  delegatedBy: string,
  delegatedTo: string,
  message?: string
): Promise<void> {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Uppdatera ärendet
    await connection.execute(`UPDATE employment_cases_new SET owner = ? WHERE case_number = ?`, [
      delegatedTo,
      caseId,
    ]);

    // Hämta det numeriska ID:t för case_delegations och case_history
    const [caseRows] = await connection.execute<RowDataPacket[]>(
      `SELECT id FROM employment_cases_new WHERE case_number = ?`,
      [caseId]
    );
    const numericCaseId = caseRows[0]?.id;

    // Skapa delegationspost
    await connection.execute(
      `INSERT INTO case_delegations (case_id, delegated_by, delegated_to, message)
       VALUES (?, ?, ?, ?)`,
      [numericCaseId, delegatedBy, delegatedTo, message ?? null]
    );

    // Logga händelsen
    await connection.execute(
      `INSERT INTO case_history (case_id, user_id, action, new_value, notes)
       VALUES (?, ?, 'delegated', ?, ?)`,
      [numericCaseId, delegatedBy, delegatedTo, message ?? 'Ärende delegerat']
    );

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Hämtar konteringsrader för ett ärende
 */
export async function getAccountingRows(caseId: string): Promise<RowDataPacket[]> {
  const query = `
    SELECT
      ar.id,
      ar.responsibility_code,
      ar.operation,
      ar.activity,
      ar.project,
      ar.object,
      ar.counterpart,
      ar.percentage,
      ar.valid_from,
      ar.valid_to,
      ar.description,
      ar.sort_order
    FROM accounting_rows ar
    WHERE ar.case_id = ?
    ORDER BY ar.sort_order ASC
  `;

  const [rows] = await pool.execute<RowDataPacket[]>(query, [caseId]);
  return rows;
}

/**
 * Hämtar registerutdrag för en specifik anställning
 */
export async function getRegisterExtracts(employmentDetailId: number): Promise<RowDataPacket[]> {
  const query = `
    SELECT
      ere.id,
      ret.code as type_code,
      ret.name as type_name,
      ere.issued_date,
      ere.valid_until,
      ere.notes
    FROM employee_register_extracts ere
    LEFT JOIN register_extract_types ret ON ret.id = ere.extract_type_id
    WHERE ere.employment_detail_id = ?
    ORDER BY ere.issued_date DESC
  `;

  const [rows] = await pool.execute<RowDataPacket[]>(query, [employmentDetailId]);
  return rows;
}

/**
 * Hämtar lönetillägg för en anställning
 */
export async function getSalarySupplements(employmentDetailId: number): Promise<RowDataPacket[]> {
  const query = `
    SELECT
      ss.id,
      ssn.code as supplement_code,
      ssn.name as supplement_name,
      ss.amount,
      ss.valid_from,
      ss.valid_until,
      ss.notes
    FROM salary_supplements ss
    LEFT JOIN salary_supplement_notes ssn ON ssn.code = ss.supplement_note_code
    WHERE ss.employment_detail_id = ?
    ORDER BY ss.valid_from DESC
  `;

  const [rows] = await pool.execute<RowDataPacket[]>(query, [employmentDetailId]);
  return rows;
}

/**
 * Hämtar signaturer för ett ärende
 */
export async function getCaseSignatures(caseId: string): Promise<RowDataPacket[]> {
  const query = `
    SELECT
      ecs.id,
      ecs.case_id,
      ecs.user_id,
      ecs.signature_type,
      ecs.signed_at,
      ecs.signing_method,
      -- BankID-namnet gäller före kontonamnet; arbetstagaren har inget konto
      COALESCE(ecs.signer_name, u.name) as user_name,
      -- Bara maskerat personnummer lämnar servern (ÅÅÅÅMMDD-XXXX)
      IF(ecs.signer_personal_number IS NULL, NULL, CONCAT(LEFT(ecs.signer_personal_number, 8), '-XXXX')) as personal_number_masked
    FROM employment_case_signatures ecs
    LEFT JOIN users u ON ecs.user_id = u.id
    WHERE ecs.case_id = ?
    ORDER BY ecs.signed_at ASC
  `;

  const [rows] = await pool.execute<RowDataPacket[]>(query, [caseId]);
  return rows;
}

/**
 * Skapar en signatur för ett ärende
 */
export async function createCaseSignature(
  caseId: string,
  userId: string,
  signatureType: 'manager' | 'employee',
  ipAddress?: string,
  userAgent?: string
): Promise<number> {
  const query = `
    INSERT INTO employment_case_signatures (
      case_id,
      user_id,
      signature_type,
      ip_address,
      user_agent
    ) VALUES (?, ?, ?, ?, ?)
  `;

  const [result] = await pool.execute<ResultSetHeader>(query, [
    caseId,
    userId,
    signatureType,
    ipAddress ?? null,
    userAgent ?? null,
  ]);

  return result.insertId;
}

/**
 * Kontrollerar om ett ärende har alla nödvändiga signaturer
 */
export async function checkIfCaseFullySigned(caseId: string): Promise<boolean> {
  const query = `
    SELECT COUNT(DISTINCT signature_type) as signature_count
    FROM employment_case_signatures
    WHERE case_id = ?
  `;

  const [rows] = await pool.execute<RowDataPacket[]>(query, [caseId]);

  // Ärendet är fullt signerat när både manager och employee har signerat (2 signaturer)
  return rows[0]?.signature_count === 2;
}

/**
 * Hämtar historik för ett ärende
 */
export async function getCaseHistory(caseId: string): Promise<CaseHistoryEntry[]> {
  // Hämta numeriskt ID från case_number
  const [caseRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id FROM employment_cases_new WHERE id = ?`,
    [caseId]
  );

  if (caseRows.length === 0) {
    return [];
  }

  const numericCaseId = caseRows[0].id;

  const query = `
    SELECT ch.*, u.name as user_name
    FROM case_history ch
    LEFT JOIN users u ON ch.user_id = u.id
    WHERE ch.case_id = ?
    ORDER BY ch.created_at DESC
  `;

  const [rows] = await pool.execute<RowDataPacket[]>(query, [numericCaseId]);
  return rows as CaseHistoryEntry[];
}

/**
 * Loggar en händelse i ärendehistoriken
 */
export async function logCaseHistory(
  caseId: string,
  userId: string,
  action: 'created' | 'updated' | 'status_changed' | 'delegated' | 'deleted' | 'exported',
  fieldName?: string,
  oldValue?: string,
  newValue?: string,
  notes?: string
): Promise<void> {
  // Hämta numeriskt ID från case_number
  const [caseRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id FROM employment_cases_new WHERE id = ?`,
    [caseId]
  );

  if (caseRows.length === 0) {
    throw new Error(`Case not found: ${caseId}`);
  }

  const numericCaseId = caseRows[0].id;

  const query = `
    INSERT INTO case_history (case_id, user_id, action, field_name, old_value, new_value, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;

  await pool.execute(query, [
    numericCaseId,
    userId,
    action,
    fieldName ?? null,
    oldValue ?? null,
    newValue ?? null,
    notes ?? null,
  ]);
}

/**
 * Genererar unikt ärende-ID
 */
export async function generateCaseId(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `ANS-${year}-`;

  const query = `
    SELECT case_number as id FROM employment_cases_new
    WHERE id LIKE ?
    ORDER BY case_number DESC
    LIMIT 1
  `;

  const [rows] = await pool.execute<RowDataPacket[]>(query, [`${prefix}%`]);

  if (rows.length === 0) {
    return `${prefix}00001`;
  }

  const lastId = rows[0].id as string;
  const lastNumber = parseInt(lastId.split('-')[2]);
  const nextNumber = (lastNumber + 1).toString().padStart(5, '0');

  return `${prefix}${nextNumber}`;
}

/**
 * Hämtar ett ärende med all detaljinformation (historik, kontering, registerutdrag,
 * lönetillägg, signaturer). Används av ärendevyn och PDF-exporten.
 */
export async function loadCaseDetail(caseId: string) {
  const employmentCase = await getCaseByIdDetailed(caseId);
  if (!employmentCase) return null;

  const detailId = employmentCase.employment_detail_id;
  const [history, accountingRows, registerExtracts, salarySupplements, signatures] = await Promise.all([
    getCaseHistory(caseId),
    getAccountingRows(caseId),
    detailId ? getRegisterExtracts(detailId) : Promise.resolve([]),
    detailId ? getSalarySupplements(detailId) : Promise.resolve([]),
    getCaseSignatures(caseId),
  ]);

  return { case: employmentCase, history, accountingRows, registerExtracts, salarySupplements, signatures };
}
