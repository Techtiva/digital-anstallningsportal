import { createHmac } from 'crypto';
import { readFileSync } from 'fs';
import { request } from 'https';
import { resolve } from 'path';
import { env } from '@/lib/env';

/**
 * Klient för BankID RP API v6 (https://developers.bankid.com). Anropen kräver ömsesidig TLS med
 * RP-certifikatet; standardinställningen är BankIDs testmiljö.
 */

export class BankIdError extends Error {
  constructor(
    message: string,
    readonly errorCode?: string
  ) {
    super(message);
  }
}

export class BankIdNotConfiguredError extends Error {}

interface Credentials {
  cert: Buffer;
  key: Buffer;
  ca: Buffer;
  passphrase?: string;
}

let credentials: Credentials | null = null;

function getCredentials(): Credentials {
  if (!credentials) {
    if (!env.BANKID_CERT_PATH || !env.BANKID_KEY_PATH || !env.BANKID_CA_PATH) {
      throw new BankIdNotConfiguredError('BANKID_CERT_PATH, BANKID_KEY_PATH and BANKID_CA_PATH must be set');
    }
    const read = (path: string) => readFileSync(resolve(process.cwd(), path));
    credentials = {
      cert: read(env.BANKID_CERT_PATH),
      key: read(env.BANKID_KEY_PATH),
      ca: read(env.BANKID_CA_PATH),
      passphrase: env.BANKID_KEY_PASSPHRASE,
    };
  }
  return credentials;
}

export function isBankIdConfigured(): boolean {
  return Boolean(env.BANKID_CERT_PATH && env.BANKID_KEY_PATH && env.BANKID_CA_PATH);
}

const TIMEOUT_MS = 15_000;

function bankIdRequest<T>(path: string, body: object): Promise<T> {
  const creds = getCredentials();
  return new Promise((resolvePromise, reject) => {
    const req = request(
      `${env.BANKID_API_URL}${path}`,
      {
        method: 'POST',
        ...creds,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        headers: { 'Content-Type': 'application/json' },
        timeout: TIMEOUT_MS,
      },
      (res) => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => (data += chunk));
        res.on('end', () => {
          const parsed = data ? (JSON.parse(data) as Record<string, unknown>) : {};
          if (res.statusCode === 200) {
            resolvePromise(parsed as T);
          } else {
            const code = typeof parsed.errorCode === 'string' ? parsed.errorCode : undefined;
            reject(new BankIdError(`BankID ${path} ${res.statusCode}: ${code ?? ''} ${String(parsed.details ?? '')}`, code));
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new BankIdError(`BankID ${path} timed out`)));
    req.on('error', (error) => reject(error instanceof BankIdError ? error : new BankIdError(error.message)));
    req.end(JSON.stringify(body));
  });
}

const base64 = (value: string) => Buffer.from(value, 'utf8').toString('base64');

export interface SignOrder {
  orderRef: string;
  autoStartToken: string;
  qrStartToken: string;
  qrStartSecret: string;
}

export function startSign(params: {
  endUserIp: string;
  /** Visas för användaren i BankID-appen (simpleMarkdownV1) */
  userVisibleData: string;
  /** Signeras men visas inte; här dokumentets hash */
  userNonVisibleData: string;
  /** Om satt får bara denna person signera */
  personalNumber?: string;
}): Promise<SignOrder> {
  return bankIdRequest<SignOrder>('/sign', {
    endUserIp: params.endUserIp,
    userVisibleData: base64(params.userVisibleData),
    userVisibleDataFormat: 'simpleMarkdownV1',
    userNonVisibleData: base64(params.userNonVisibleData),
    ...(params.personalNumber && { requirement: { personalNumber: params.personalNumber } }),
  });
}

export interface CompletionData {
  user: { personalNumber: string; name: string; givenName: string; surname: string };
  device: { ipAddress: string };
  signature: string;
  ocspResponse: string;
}

export type CollectResult =
  | { status: 'pending'; hintCode?: string }
  | { status: 'failed'; hintCode?: string }
  | { status: 'complete'; completionData: CompletionData };

export async function collect(orderRef: string): Promise<CollectResult> {
  try {
    return await bankIdRequest<CollectResult>('/collect', { orderRef });
  } catch (error) {
    // En avbruten eller utgången order finns inte längre hos BankID
    if (error instanceof BankIdError && error.errorCode === 'invalidParameters') {
      return { status: 'failed', hintCode: 'cancelled' };
    }
    throw error;
  }
}

export async function cancel(orderRef: string): Promise<void> {
  await bankIdRequest('/cancel', { orderRef }).catch(() => undefined);
}

/** Data för animerad QR-kod; ska räknas om varje sekund från orderns start. */
export function qrData(qrStartToken: string, qrStartSecret: string, secondsSinceStart: number): string {
  const time = String(Math.max(0, Math.floor(secondsSinceStart)));
  const authCode = createHmac('sha256', qrStartSecret).update(time).digest('hex');
  return `bankid.${qrStartToken}.${time}.${authCode}`;
}

/**
 * Kontrollerar att BankID:s signatur-XML innehåller exakt den osynliga data vi skickade,
 * dvs. att det är vårt dokument (hash) som har signerats.
 */
export function signatureCoversData(signatureBase64: string, userNonVisibleData: string): boolean {
  const xml = Buffer.from(signatureBase64, 'base64').toString('utf8');
  const match = /<usrNonVisibleData>([^<]*)<\/usrNonVisibleData>/.exec(xml);
  return match?.[1]?.trim() === base64(userNonVisibleData);
}

// BankIDs rekommenderade användarmeddelanden (RFA-koder), för QR-flödet
const messages = {
  rfa1: 'Starta BankID-appen och läs av QR-koden.',
  rfa3: 'Åtgärden avbruten. Försök igen.',
  rfa4: 'En identifiering eller underskrift för det här personnumret är redan påbörjad. Försök igen.',
  rfa5: 'Internt tekniskt fel. Försök igen.',
  rfa6: 'Åtgärden avbruten.',
  rfa8: 'BankID-appen svarar inte. Kontrollera att den är startad och att du har internetanslutning. Om du inte har något giltigt BankID kan du skaffa ett hos din bank. Försök sedan igen.',
  rfa9: 'Skriv in din säkerhetskod i BankID-appen och välj Skriv under.',
  rfa13: 'Försöker starta BankID-appen.',
  rfa16: 'Det BankID du försöker använda är för gammalt eller spärrat. Använd ett annat BankID eller skaffa ett nytt hos din bank.',
  rfa17b: 'Misslyckades att läsa av QR-koden. Starta BankID-appen och läs av QR-koden. Kontrollera att BankID-appen är uppdaterad. Om du inte har BankID-appen måste du installera den och skaffa ett BankID hos din bank.',
  rfa21: 'Underskrift pågår.',
  rfa22: 'Okänt fel. Försök igen.',
  rfa23: 'Fotografera och läs av din ID-handling med BankID-appen.',
};

export function hintMessage(status: 'pending' | 'failed' | 'complete', hintCode?: string): string {
  if (status === 'complete') return 'Underskriften är klar.';
  if (status === 'pending') {
    switch (hintCode) {
      case 'outstandingTransaction':
      case 'noClient':
        return messages.rfa1;
      case 'started':
        return messages.rfa13;
      case 'userSign':
        return messages.rfa9;
      case 'userMrtd':
        return messages.rfa23;
      default:
        return messages.rfa21;
    }
  }
  switch (hintCode) {
    case 'expiredTransaction':
      return messages.rfa8;
    case 'certificateErr':
      return messages.rfa16;
    case 'userCancel':
      return messages.rfa6;
    case 'cancelled':
      return messages.rfa3;
    case 'startFailed':
      return messages.rfa17b;
    default:
      return messages.rfa22;
  }
}

/** Meddelande för fel vid start av en order (errorCode från BankID). */
export function startErrorMessage(error: unknown): string {
  if (error instanceof BankIdError && error.errorCode === 'alreadyInProgress') return messages.rfa4;
  return messages.rfa5;
}
