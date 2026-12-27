import nodemailer, { type Transporter } from 'nodemailer';
import { getSettings, settingsVersion } from './settings/store';
import type { SmtpSettings } from './settings/schema';

/**
 * E-post via SMTP-servern i systeminställningarna. Transporten byggs om när inställningarna ändras.
 */

export class MailNotConfiguredError extends Error {
  constructor() {
    super('E-post är inte konfigurerad (Systeminställningar > E-post)');
  }
}

let cached: { version: string; transporter: Transporter; settings: SmtpSettings } | null = null;

export function createSmtpTransport(s: SmtpSettings): Transporter {
  return nodemailer.createTransport({
    host: s.host,
    port: s.port,
    // tls: krypterat från start; starttls: uppgradera och kräv det; none: aldrig uppgradera
    secure: s.security === 'tls',
    requireTLS: s.security === 'starttls',
    ignoreTLS: s.security === 'none',
    ...(s.username && { auth: { user: s.username, pass: s.password } }),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
  });
}

async function getTransport(): Promise<{ transporter: Transporter; settings: SmtpSettings }> {
  const version = await settingsVersion();
  if (cached?.version !== version) {
    const settings = await getSettings('smtp');
    if (!settings.enabled || !settings.host) throw new MailNotConfiguredError();
    cached = { version, transporter: createSmtpTransport(settings), settings };
  }
  return cached;
}

export async function isMailConfigured(): Promise<boolean> {
  const s = await getSettings('smtp');
  return s.enabled && Boolean(s.host) && Boolean(s.fromAddress);
}

export async function sendMail(message: { to: string; subject: string; text: string; html?: string }): Promise<void> {
  const { transporter, settings } = await getTransport();
  await transporter.sendMail({
    from: smtpFrom(settings),
    ...message,
  });
}

export function smtpFrom(s: SmtpSettings) {
  return s.fromName ? { name: s.fromName, address: s.fromAddress } : s.fromAddress;
}
