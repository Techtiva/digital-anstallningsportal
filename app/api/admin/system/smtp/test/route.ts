import type { NextRequest } from 'next/server';
import { getBranding } from '@/lib/branding';
import { createSmtpTransport, smtpFrom } from '@/lib/mail';
import { requireSystemAdmin } from '@/lib/settings/http';
import { resolveDraft } from '@/lib/settings/store';

/**
 * POST /api/admin/system/smtp/test
 * Body: { value } med formulärets (ev. osparade) SMTP-inställningar. Ansluter, loggar in och
 * skickar ett testmejl till den inloggades adress.
 */
export async function POST(req: NextRequest) {
  const auth = await requireSystemAdmin(req);
  if (auth.response) return auth.response;

  try {
    const body = (await req.json()) as { value?: unknown };
    const settings = await resolveDraft('smtp', body.value);
    if (!settings.host || !settings.fromAddress) {
      return Response.json({ error: 'Ange SMTP-server och avsändaradress' }, { status: 400 });
    }

    // Samma transport som riktiga mejl; verify ger tydligare fel för anslutning och inloggning
    const transport = createSmtpTransport(settings);
    await transport.verify();
    await transport.sendMail({
      from: smtpFrom(settings),
      to: auth.user.email,
      subject: `Testmejl från ${(await getBranding()).appName}`,
      text: 'Det här är ett testmejl. E-postinställningarna fungerar.',
    });
    return Response.json({ message: `Testmejl skickat till ${auth.user.email}` });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn('SMTP test failed:', message);
    return Response.json({ error: `Misslyckades: ${message}` }, { status: 502 });
  }
}
