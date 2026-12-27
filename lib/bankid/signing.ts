import { createHash, randomBytes } from 'crypto';
import { mapApiToUi } from '@/lib/case-detail-mapper';
import pool from '@/lib/db';
import { loadCaseDetail } from '@/lib/db-cases';
import { env } from '@/lib/env';
import { getKeyStore } from '@/lib/kv-store';
import { isMailConfigured, sendMail } from '@/lib/mail';
import { createNotificationsForUsers, getUsersToNotify } from '@/lib/notifications';
import { getSettings } from '@/lib/settings/store';
import type { CaseDetailResponse, UiCase } from '@/types/case-detail';
import { buildSigningDocument, normalizePersonalNumber, signingVisibleText, type SigningDocument } from './case-document';
import {
  cancel,
  collect,
  hintMessage,
  qrData,
  signatureCoversData,
  startSign,
  type CompletionData,
} from './client';
import { requireManagerSigner } from './signers';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';

/**
 * Signeringsflödet med BankID: chefen signerar i appen, arbetstagaren via en engångslänk.
 * Pågående order ligger i delad lagring (Redis), så valfri app-instans kan svara på pollningen.
 */

const ORDER_TTL_MS = 5 * 60 * 1000;
// BankID: anropa /collect högst var 2:a sekund
const COLLECT_INTERVAL_MS = 2000;
const LINK_TTL_DAYS = 14;
const SIGNABLE_STATUSES = ['ONGOING', 'PENDING_APPROVAL'];

export class SigningError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

interface PendingOrder {
  kind: 'manager' | 'employee';
  caseId: string;
  /** Chefens användar-id, eller signeringslänkens id för arbetstagaren */
  ownerId: string;
  documentHash: string;
  qrStartToken: string;
  qrStartSecret: string;
  startedAt: number;
  lastCollectAt: number;
}

const orders = () => getKeyStore('bankid:');

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

/** Klientens IP enligt lastbalanseraren; BankID kräver endUserIp */
export function endUserIp(headers: Headers): string {
  return headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? headers.get('x-real-ip') ?? '127.0.0.1';
}

interface SigningCase {
  uiCase: UiCase;
  document: SigningDocument;
  statusCode: string;
  signatureTypes: Set<string>;
}

async function loadSigningCase(caseId: string): Promise<SigningCase> {
  const detail = (await loadCaseDetail(caseId)) as CaseDetailResponse | null;
  if (!detail) throw new SigningError('Ärendet kunde inte hittas', 404);
  const uiCase = mapApiToUi(
    detail.case,
    detail.history,
    detail.accountingRows,
    detail.registerExtracts,
    detail.salarySupplements,
    detail.signatures
  );
  const [statusRows] = await pool.execute<RowDataPacket[]>(
    `SELECT cs.code FROM employment_cases_new ec JOIN case_statuses cs ON cs.id = ec.status_id WHERE ec.id = ?`,
    [caseId]
  );
  return {
    uiCase,
    document: buildSigningDocument(uiCase),
    statusCode: (statusRows[0]?.code as string | undefined) ?? '',
    signatureTypes: new Set((detail.signatures ?? []).map((s) => s.signature_type)),
  };
}

async function saveOrder(orderRef: string, order: PendingOrder) {
  await orders().set(orderRef, JSON.stringify(order), ORDER_TTL_MS);
}

async function startOrder(params: {
  kind: PendingOrder['kind'];
  caseId: string;
  ownerId: string;
  document: SigningDocument;
  uiCase: UiCase;
  ip: string;
  personalNumber?: string;
}) {
  const { kind, caseId, ownerId, document, ip, personalNumber } = params;
  // Texten i BankID-appen: egen inledning för chef och arbetstagare (Systeminställningar > Signering)
  const visibleText = signingVisibleText(params.uiCase, kind, await getSettings('signing'), document.hash);
  const order = await startSign({
    endUserIp: ip,
    userVisibleData: visibleText,
    userNonVisibleData: document.hash,
    personalNumber,
  });
  const now = Date.now();
  await saveOrder(order.orderRef, {
    kind,
    caseId,
    ownerId,
    documentHash: document.hash,
    qrStartToken: order.qrStartToken,
    qrStartSecret: order.qrStartSecret,
    startedAt: now,
    lastCollectAt: 0,
  });
  return {
    orderRef: order.orderRef,
    autoStartToken: order.autoStartToken,
    qr: qrData(order.qrStartToken, order.qrStartSecret, 0),
  };
}

// ---------- Chefen ----------

export async function startManagerSigning(caseId: string, userId: string, ip: string) {
  const sc = await loadSigningCase(caseId);
  if (!SIGNABLE_STATUSES.includes(sc.statusCode)) {
    throw new SigningError('Ärendet kan inte signeras i sin nuvarande status', 409);
  }
  if (sc.signatureTypes.has('manager')) {
    throw new SigningError('Ärendet är redan signerat av chef', 409);
  }
  // Kontrolleras före chefens signatur, annars kan arbetstagaren aldrig signera
  if (!normalizePersonalNumber(sc.uiCase.employee.personalNumber)) {
    throw new SigningError('Arbetstagarens personnummer måste anges med 12 siffror (ÅÅÅÅMMDDNNNN) innan ärendet kan signeras', 400);
  }
  // Bara utsedd eller andra chef, och BankID släpper bara fram just den personen
  const personalNumber = await requireManagerSigner(caseId, userId);
  return startOrder({ kind: 'manager', caseId, ownerId: userId, document: sc.document, uiCase: sc.uiCase, ip, personalNumber });
}

// ---------- Pollning (gemensam) ----------

export type PollResult =
  | { status: 'pending' | 'failed'; message: string; qr?: string }
  | { status: 'complete'; message: string; employeeSignUrl?: string; emailedTo?: string; fullySigned?: boolean };

async function pollOrder(
  orderRef: string,
  owner: { kind: PendingOrder['kind']; caseId: string; ownerId: string },
  onComplete: (order: PendingOrder, data: CompletionData) => Promise<PollResult>
): Promise<PollResult> {
  const raw = await orders().get(orderRef);
  if (!raw) throw new SigningError('Signeringen hittades inte eller har gått ut', 404);
  const order = JSON.parse(raw) as PendingOrder;
  if (order.kind !== owner.kind || order.caseId !== owner.caseId || order.ownerId !== owner.ownerId) {
    throw new SigningError('Signeringen hittades inte eller har gått ut', 404);
  }

  const now = Date.now();
  const qr = qrData(order.qrStartToken, order.qrStartSecret, (now - order.startedAt) / 1000);
  if (now - order.lastCollectAt < COLLECT_INTERVAL_MS) {
    return { status: 'pending', message: hintMessage('pending', 'outstandingTransaction'), qr };
  }

  await saveOrder(orderRef, { ...order, lastCollectAt: now });
  const result = await collect(orderRef);
  if (result.status === 'pending') {
    return { status: 'pending', message: hintMessage('pending', result.hintCode), qr };
  }
  if (result.status === 'failed') {
    await orders().take(orderRef);
    return { status: 'failed', message: hintMessage('failed', result.hintCode) };
  }

  // Bara den instans som tar ordern sparar signaturen
  if (!(await orders().take(orderRef))) {
    return { status: 'complete', message: hintMessage('complete') };
  }
  if (!signatureCoversData(result.completionData.signature, order.documentHash)) {
    throw new SigningError('Underskriften gäller inte det här dokumentet', 422);
  }
  return onComplete(order, result.completionData);
}

export async function cancelOrder(orderRef: string, owner: { kind: PendingOrder['kind']; caseId: string; ownerId: string }) {
  const raw = await orders().get(orderRef);
  if (!raw) return;
  const order = JSON.parse(raw) as PendingOrder;
  if (order.kind !== owner.kind || order.caseId !== owner.caseId || order.ownerId !== owner.ownerId) return;
  await orders().take(orderRef);
  await cancel(orderRef);
}

async function insertSignature(
  connection: PoolConnection,
  params: { caseId: string; userId: string | null; type: 'manager' | 'employee'; orderRef: string; documentHash: string; data: CompletionData }
) {
  const { data } = params;
  await connection.execute(
    `INSERT INTO employment_case_signatures
       (case_id, user_id, signature_type, ip_address, user_agent, signing_method, signer_personal_number,
        signer_name, document_hash, bankid_order_ref, bankid_signature, bankid_ocsp_response)
     VALUES (?, ?, ?, ?, NULL, 'bankid', ?, ?, ?, ?, ?, ?)`,
    [
      params.caseId,
      params.userId,
      params.type,
      data.device?.ipAddress ?? null,
      data.user.personalNumber,
      data.user.name,
      params.documentHash,
      params.orderRef,
      data.signature,
      data.ocspResponse,
    ]
  );
}

/** Skapar en ny engångslänk till arbetstagaren; tidigare oanvända länkar för ärendet slutar gälla. */
async function createEmployeeLink(
  connection: PoolConnection,
  link: { caseId: string; personalNumber: string; documentHash: string; createdBy: string }
): Promise<string> {
  const { caseId, personalNumber, documentHash, createdBy } = link;
  const token = randomBytes(32).toString('base64url');
  await connection.execute(
    `UPDATE case_sign_requests SET expires_at = NOW() WHERE case_id = ? AND used_at IS NULL AND expires_at > NOW()`,
    [caseId]
  );
  await connection.execute(
    `INSERT INTO case_sign_requests (case_id, token_hash, personal_number, document_hash, expires_at, created_by)
     VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ${LINK_TTL_DAYS} DAY), ?)`,
    [caseId, sha256(token), personalNumber, documentHash, createdBy]
  );
  return `${env.NEXTAUTH_URL}/sign/${token}`;
}

/**
 * Mejlar signeringslänken till arbetstagaren om e-post är konfigurerad och ärendet har en adress.
 * Ett misslyckat utskick fäller inte signeringen; chefen kan alltid kopiera länken.
 */
async function emailEmployeeLink(c: UiCase, url: string): Promise<string | undefined> {
  const to = c.employee.email?.trim();
  if (!to || !(await isMailConfigured())) return undefined;
  const name = `${c.employee.firstName} ${c.employee.lastName}`.trim();
  try {
    await sendMail({
      to,
      subject: 'Ditt anställningsavtal väntar på din signatur',
      text: [
        `Hej ${name},`,
        '',
        `Ditt anställningsavtal (ärende #${c.id}) är klart och väntar på din signatur med BankID.`,
        '',
        `Öppna länken för att läsa avtalet och signera: ${url}`,
        '',
        `Länken är personlig och gäller i ${LINK_TTL_DAYS} dagar.`,
      ].join('\n'),
    });
    return to;
  } catch (error) {
    console.error(`Could not email signing link for case ${c.id}:`, error);
    return undefined;
  }
}

async function inTransaction<T>(work: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export function pollManagerSigning(caseId: string, userId: string, orderRef: string): Promise<PollResult> {
  return pollOrder(orderRef, { kind: 'manager', caseId, ownerId: userId }, async (order, data) => {
    // BankID har redan krävt personnumret; kontrollera ändå svaret, och att användaren fortfarande
    // är chef för ärendet (den andra chefen kan ha bytts under signeringen)
    if (data.user.personalNumber !== (await requireManagerSigner(caseId, userId))) {
      throw new SigningError('Underskriften kommer från fel person', 403);
    }
    const sc = await loadSigningCase(caseId);
    const personalNumber = normalizePersonalNumber(sc.uiCase.employee.personalNumber)!;
    const employeeSignUrl = await inTransaction(async (connection) => {
      await insertSignature(connection, { caseId, userId, type: 'manager', orderRef, documentHash: order.documentHash, data });
      await connection.execute(`INSERT INTO case_history (case_id, user_id, action, notes) VALUES (?, ?, 'signed', ?)`, [
        caseId,
        userId,
        `Signerad med BankID av ${data.user.name}`,
      ]);
      return createEmployeeLink(connection, { caseId, personalNumber, documentHash: order.documentHash, createdBy: userId });
    });
    await notify(caseId, userId, {
      type: 'CASE_STATUS_CHANGED',
      title: 'Ärende signerat av chef',
      message: `Ärende ${caseId} har signerats av ${data.user.name} och väntar på arbetstagarens signatur`,
    });
    const emailedTo = await emailEmployeeLink(sc.uiCase, employeeSignUrl);
    return { status: 'complete', message: hintMessage('complete'), employeeSignUrl, emailedTo };
  });
}

/** Ny länk till arbetstagaren när chefen redan signerat (t.ex. om länken tappats bort) */
export async function renewEmployeeLink(caseId: string, userId: string): Promise<{ employeeSignUrl: string; emailedTo?: string }> {
  const sc = await loadSigningCase(caseId);
  if (!sc.signatureTypes.has('manager') || sc.signatureTypes.has('employee')) {
    throw new SigningError('Länk kan bara skapas när chefen signerat och arbetstagaren inte', 409);
  }
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT document_hash FROM employment_case_signatures WHERE case_id = ? AND signature_type = 'manager'`,
    [caseId]
  );
  if (rows[0]?.document_hash !== sc.document.hash) {
    throw new SigningError('Ärendet har ändrats efter chefens signatur och måste signeras om', 409);
  }
  const personalNumber = normalizePersonalNumber(sc.uiCase.employee.personalNumber);
  if (!personalNumber) throw new SigningError('Arbetstagarens personnummer måste anges med 12 siffror', 400);
  const employeeSignUrl = await inTransaction((connection) =>
    createEmployeeLink(connection, { caseId, personalNumber, documentHash: sc.document.hash, createdBy: userId })
  );
  return { employeeSignUrl, emailedTo: await emailEmployeeLink(sc.uiCase, employeeSignUrl) };
}

// ---------- Arbetstagaren (publik länk) ----------

interface SignRequest {
  id: number;
  caseId: string;
  personalNumber: string;
  documentHash: string;
  createdBy: string;
}

/** Validerar länken: finns, oanvänd, ej utgången, och ärendet är oförändrat sedan chefen signerade. */
async function resolveLink(token: string): Promise<{ request: SignRequest; sc: SigningCase }> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, case_id, personal_number, document_hash, created_by FROM case_sign_requests
     WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()`,
    [sha256(token)]
  );
  const row = rows[0];
  if (!row) throw new SigningError('Länken är ogiltig, redan använd eller har gått ut', 404);
  const request: SignRequest = {
    id: row.id as number,
    caseId: String(row.case_id),
    personalNumber: row.personal_number as string,
    documentHash: row.document_hash as string,
    createdBy: row.created_by as string,
  };
  const sc = await loadSigningCase(request.caseId);
  if (sc.document.hash !== request.documentHash) {
    throw new SigningError('Avtalet har ändrats sedan länken skapades. Be din chef om en ny länk.', 409);
  }
  if (sc.signatureTypes.has('employee')) {
    throw new SigningError('Avtalet är redan signerat', 409);
  }
  return { request, sc };
}

/** Det arbetstagaren ser innan signering */
export async function getEmployeeSigningView(token: string) {
  const { sc } = await resolveLink(token);
  const c = sc.uiCase;
  return {
    caseId: c.id,
    employeeName: `${c.employee.firstName} ${c.employee.lastName}`.trim(),
    jobTitle: c.employmentDetails.jobTitle,
    department: c.employmentDetails.department,
    employmentType: c.employmentDetails.employmentType,
    startDate: c.employmentDetails.startDate,
    endDate: c.employmentDetails.endDate,
    employmentLevel: Number(c.employmentDetails.employmentLevel) || null,
    workplace: c.employmentDetails.workplace,
    collectiveAgreement: c.employmentDetails.collectiveAgreement,
    salaryType: c.salaryInfo.salaryType,
    monthlySalary: Number(c.salaryInfo.monthlySalary) || null,
    hourlySalary: Number(c.salaryInfo.hourlySalary) || null,
    documentHash: sc.document.hash,
  };
}

export async function startEmployeeSigning(token: string, ip: string) {
  const { request, sc } = await resolveLink(token);
  return startOrder({
    kind: 'employee',
    caseId: request.caseId,
    ownerId: String(request.id),
    document: sc.document,
    uiCase: sc.uiCase,
    ip,
    personalNumber: request.personalNumber,
  });
}

export async function cancelEmployeeSigning(token: string, orderRef: string) {
  const { request } = await resolveLink(token);
  await cancelOrder(orderRef, { kind: 'employee', caseId: request.caseId, ownerId: String(request.id) });
}

export async function pollEmployeeSigning(token: string, orderRef: string): Promise<PollResult> {
  const { request } = await resolveLink(token);
  return pollOrder(orderRef, { kind: 'employee', caseId: request.caseId, ownerId: String(request.id) }, async (order, data) => {
    // BankID har redan krävt personnumret; kontrollera ändå svaret
    if (data.user.personalNumber !== request.personalNumber) {
      throw new SigningError('Underskriften kommer från fel person', 403);
    }
    const caseId = request.caseId;
    const fullySigned = await inTransaction(async (connection) => {
      await insertSignature(connection, { caseId, userId: null, type: 'employee', orderRef, documentHash: order.documentHash, data });
      await connection.execute(`UPDATE case_sign_requests SET used_at = NOW() WHERE id = ?`, [request.id]);
      // case_history kräver en användare: loggas på chefen som skapade länken, med arbetstagarens namn
      await connection.execute(
        `INSERT INTO case_history (case_id, user_id, action, notes) VALUES (?, ?, 'employee_signed', ?)`,
        [caseId, request.createdBy, `Signerad med BankID av ${data.user.name}`]
      );
      const [count] = await connection.execute<RowDataPacket[]>(
        `SELECT COUNT(DISTINCT signature_type) AS n FROM employment_case_signatures WHERE case_id = ? AND signing_method = 'bankid'`,
        [caseId]
      );
      const complete = Number(count[0]?.n) === 2;
      if (complete) {
        await connection.execute(
          `UPDATE employment_cases_new SET status_id = (SELECT id FROM case_statuses WHERE code = 'COMPLETED' LIMIT 1), updated_at = NOW() WHERE id = ?`,
          [caseId]
        );
        await connection.execute(`INSERT INTO case_history (case_id, user_id, action) VALUES (?, ?, 'status_changed')`, [
          caseId,
          request.createdBy,
        ]);
      }
      return complete;
    });
    await notify(caseId, undefined, {
      type: fullySigned ? 'CASE_SIGNED' : 'CASE_STATUS_CHANGED',
      title: fullySigned ? 'Ärende signerat och klart' : 'Ärende signerat av arbetstagare',
      message: fullySigned
        ? `Ärende ${caseId} har signerats av arbetstagaren ${data.user.name} och är nu klart`
        : `Ärende ${caseId} har signerats av arbetstagaren ${data.user.name}`,
    });
    return { status: 'complete', message: hintMessage('complete'), fullySigned };
  });
}

async function notify(
  caseId: string,
  excludeUserId: string | undefined,
  notification: { type: 'CASE_SIGNED' | 'CASE_STATUS_CHANGED'; title: string; message: string }
) {
  const { type, title, message } = notification;
  try {
    const userIds = await getUsersToNotify(Number(caseId), excludeUserId);
    await createNotificationsForUsers(userIds, { caseId: Number(caseId), type, title, message });
  } catch (error) {
    // Signaturen är redan sparad; en misslyckad notifiering ska inte fälla den
    console.error('Failed to create signing notification:', error);
  }
}

/** True om ärendet har någon signatur; signerade ärenden får inte ändras */
export async function caseHasSignatures(caseId: string): Promise<boolean> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT 1 FROM employment_case_signatures WHERE case_id = ? LIMIT 1',
    [caseId]
  );
  return rows.length > 0;
}
