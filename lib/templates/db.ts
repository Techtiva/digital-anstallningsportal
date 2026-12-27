/**
 * Server-only: användarnas anställningsmallar i tabellen employment_templates.
 */
import pool from '@/lib/db';
import type { TemplateFormData } from './fields';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';

export interface EmploymentTemplate {
  id: number;
  name: string;
  description: string;
  groups: string[];
  formData: TemplateFormData;
  sourceCaseId: number | null;
  createdAt: string;
}

function rowToTemplate(row: RowDataPacket): EmploymentTemplate {
  return {
    id: row.id as number,
    name: row.name as string,
    description: (row.description as string | null) ?? '',
    groups: String(row.groups_included).split(',').filter(Boolean),
    formData: JSON.parse(row.form_data as string) as TemplateFormData,
    sourceCaseId: (row.source_case_id as number | null) ?? null,
    createdAt: new Date(row.created_at as string).toISOString(),
  };
}

/** Användarens mallar, senast skapade först */
export async function listTemplates(userId: string): Promise<EmploymentTemplate[]> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, name, description, groups_included, form_data, source_case_id, created_at
     FROM employment_templates
     WHERE user_id = ?
     ORDER BY created_at DESC, id DESC`,
    [userId]
  );
  return rows.map(rowToTemplate);
}

export async function createTemplate(
  userId: string,
  template: { name: string; description: string; groups: string[]; formData: TemplateFormData; sourceCaseId: number }
): Promise<EmploymentTemplate> {
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO employment_templates (user_id, name, description, groups_included, form_data, source_case_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      userId,
      template.name,
      template.description || null,
      template.groups.join(','),
      JSON.stringify(template.formData),
      template.sourceCaseId,
    ]
  );
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, name, description, groups_included, form_data, source_case_id, created_at
     FROM employment_templates WHERE id = ?`,
    [result.insertId]
  );
  return rowToTemplate(rows[0]);
}

/** Tar bort en mall om den tillhör användaren. Returnerar false om ingen sådan mall fanns. */
export async function deleteTemplate(userId: string, id: number): Promise<boolean> {
  const [result] = await pool.execute<ResultSetHeader>(
    'DELETE FROM employment_templates WHERE id = ? AND user_id = ?',
    [id, userId]
  );
  return result.affectedRows > 0;
}
