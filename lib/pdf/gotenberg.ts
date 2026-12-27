import { env } from '@/lib/env';

export class PdfServiceError extends Error {}

const TIMEOUT_MS = 30_000;

/**
 * Konverterar HTML till PDF via Gotenberg (Chromium). Tjänsten är tillståndslös och kan
 * skalas med fler repliker bakom lastbalanseraren.
 */
export async function htmlToPdf({ index, footer }: { index: string; footer: string }): Promise<ArrayBuffer> {
  const form = new FormData();
  form.append('files', new Blob([index], { type: 'text/html' }), 'index.html');
  form.append('files', new Blob([footer], { type: 'text/html' }), 'footer.html');
  // A4 i tum, marginal nedtill rymmer sidfoten
  form.append('paperWidth', '8.27');
  form.append('paperHeight', '11.7');
  form.append('marginTop', '0.6');
  form.append('marginBottom', '0.8');
  form.append('marginLeft', '0.6');
  form.append('marginRight', '0.6');
  form.append('printBackground', 'true');

  let response: Response;
  try {
    response = await fetch(`${env.PDF_SERVICE_URL}/forms/chromium/convert/html`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new PdfServiceError(`PDF service unreachable: ${error instanceof Error ? error.message : String(error)}`);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new PdfServiceError(`PDF service returned ${response.status}: ${detail.slice(0, 200)}`);
  }
  return response.arrayBuffer();
}
