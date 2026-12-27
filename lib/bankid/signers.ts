import pool from '@/lib/db';
import { createNotificationsForUsers } from '@/lib/notifications';
import { hasFullAccess, signingRoles } from '@/lib/rbac';
import type { RowDataPacket } from 'mysql2/promise';

/**
 * Vem som får signera ett ärende som chef: den utsedda chefen (employment_details.manager_user_id),
 * eller en andra chef som HR, SystemAdmin eller den utsedda chefen lagt till om hen inte kan.
 * Signeraren måste ha ett personnummer (synkat från LDAP/SCIM); BankID kräver just det numret.
 */

export class SignerError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

export interface SignerInfo {
  id: string;
  name: string;
  email: string;
  hasPersonalNumber: boolean;
}

export interface CaseSigners {
  designated: SignerInfo | null;
  second: SignerInfo | null;
  secondSetBy: string | null;
  secondSetAt: string | null;
  managerSigned: boolean;
  statusCode: string;
}

const toInfo = (row: RowDataPacket, prefix: string): SignerInfo | null =>
  row[`${prefix}_id`]
    ? {
        id: row[`${prefix}_id`] as string,
        name: (row[`${prefix}_name`] as string | null) ?? (row[`${prefix}_email`] as string),
        email: row[`${prefix}_email`] as string,
        hasPersonalNumber: Boolean(row[`${prefix}_pnr`]),
      }
    : null;

export async function loadCaseSigners(caseId: string): Promise<CaseSigners> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT cs.code AS status_code,
            dm.id AS dm_id, dm.name AS dm_name, dm.email AS dm_email, dm.personal_number AS dm_pnr,
            sm.id AS sm_id, sm.name AS sm_name, sm.email AS sm_email, sm.personal_number AS sm_pnr,
            setter.name AS set_by_name, ec.second_manager_set_at,
            (SELECT COUNT(*) FROM employment_case_signatures s
              WHERE s.case_id = ec.id AND s.signature_type = 'manager') AS manager_signed
     FROM employment_cases_new ec
     JOIN case_statuses cs ON cs.id = ec.status_id
     LEFT JOIN employment_details ed ON ed.case_id = ec.id
     LEFT JOIN users dm ON dm.id = ed.manager_user_id
     LEFT JOIN users sm ON sm.id = ec.second_manager_user_id
     LEFT JOIN users setter ON setter.id = ec.second_manager_set_by
     WHERE ec.id = ?`,
    [caseId]
  );
  const row = rows[0];
  if (!row) throw new SignerError('Ärendet kunde inte hittas', 404);
  return {
    designated: toInfo(row, 'dm'),
    second: toInfo(row, 'sm'),
    secondSetBy: (row.set_by_name as string | null) ?? null,
    secondSetAt: row.second_manager_set_at ? new Date(row.second_manager_set_at as string).toISOString() : null,
    managerSigned: Number(row.manager_signed) > 0,
    statusCode: row.status_code as string,
  };
}

/** Den utsedda chefen eller den andra chefen */
export function isCaseManager(signers: CaseSigners, userId: string): boolean {
  return signers.designated?.id === userId || signers.second?.id === userId;
}

/** HR, SystemAdmin och den utsedda chefen får lägga till, byta och ta bort andra chef */
export function canChangeSecondManager(signers: CaseSigners, user: { id: string; role?: string }): boolean {
  return hasFullAccess(user.role) || signers.designated?.id === user.id;
}

/**
 * Kontrollerar att användaren får signera ärendet som chef och returnerar hens personnummer,
 * som BankID-ordern kräver och som svaret jämförs mot.
 */
export async function requireManagerSigner(caseId: string, userId: string): Promise<string> {
  const signers = await loadCaseSigners(caseId);
  if (!isCaseManager(signers, userId)) {
    throw new SignerError('Bara ärendets utsedda chef eller den andra chefen kan signera', 403);
  }
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT personal_number FROM users WHERE id = ?', [userId]);
  const personalNumber = rows[0]?.personal_number as string | null | undefined;
  if (!personalNumber) {
    throw new SignerError(
      'Ditt personnummer saknas, så du kan inte signera med BankID. Det synkas från användarkatalogen; kontakta en systemadministratör.',
      400
    );
  }
  return personalNumber;
}

/** Aktiva användare med en roll som får signera, för valet av andra chef */
export async function listSecondManagerCandidates(): Promise<SignerInfo[]> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT u.id, u.name, u.email, u.personal_number
     FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.disabled = 0 AND r.name IN (${signingRoles.map(() => '?').join(', ')})
     ORDER BY u.name, u.email`,
    [...signingRoles]
  );
  return rows.map((r) => ({
    id: r.id as string,
    name: (r.name as string | null) ?? (r.email as string),
    email: r.email as string,
    hasPersonalNumber: Boolean(r.personal_number),
  }));
}

/** Lägger till, byter eller (med null) tar bort den andra chefen. Loggas och meddelas. */
export async function setSecondManager(
  caseId: string,
  actor: { id: string; role?: string; name?: string | null },
  targetUserId: string | null
): Promise<CaseSigners> {
  const signers = await loadCaseSigners(caseId);
  if (!canChangeSecondManager(signers, actor)) {
    throw new SignerError('Bara HR, systemadministratör eller ärendets utsedda chef kan ändra andra chef', 403);
  }
  if (signers.managerSigned) throw new SignerError('Chefen har redan signerat ärendet', 409);
  if (['COMPLETED', 'CANCELLED'].includes(signers.statusCode)) {
    throw new SignerError('Ärendet är avslutat', 409);
  }

  if (targetUserId) {
    if (targetUserId === signers.designated?.id) {
      throw new SignerError('Den utsedda chefen kan redan signera', 400);
    }
    const candidate = (await listSecondManagerCandidates()).find((c) => c.id === targetUserId);
    if (!candidate) throw new SignerError('Användaren finns inte, är inaktiv eller har ingen roll som får signera', 400);
    if (!candidate.hasPersonalNumber) {
      throw new SignerError(`${candidate.name} saknar personnummer och kan inte signera med BankID`, 400);
    }
  }

  await pool.execute(
    `UPDATE employment_cases_new
     SET second_manager_user_id = ?, second_manager_set_by = ?, second_manager_set_at = ${targetUserId ? 'NOW()' : 'NULL'}
     WHERE id = ?`,
    [targetUserId, targetUserId ? actor.id : null, caseId]
  );
  const updated = await loadCaseSigners(caseId);

  const notes = updated.second
    ? `Andra chef: ${updated.second.name}`
    : `Andra chef borttagen${signers.second ? ` (${signers.second.name})` : ''}`;
  await pool.execute(
    `INSERT INTO case_history (case_id, user_id, action, notes) VALUES (?, ?, ?, ?)`,
    [caseId, actor.id, updated.second ? 'second_manager_set' : 'second_manager_removed', notes]
  );
  if (updated.second && updated.second.id !== actor.id) {
    // Ändringen är redan sparad; en misslyckad notifiering ska inte fälla den
    await createNotificationsForUsers([updated.second.id], {
      caseId: Number(caseId),
      type: 'CASE_ASSIGNED',
      title: 'Du kan signera ett ärende',
      message: `${actor.name ?? 'En användare'} har lagt till dig som andra chef för ärende ${caseId}. Du kan signera i stället för ${signers.designated?.name ?? 'den utsedda chefen'}.`,
    }).catch((error: unknown) => console.error('Failed to notify second manager:', error));
  }
  return updated;
}
