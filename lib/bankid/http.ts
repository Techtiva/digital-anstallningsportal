import { BankIdError, BankIdNotConfiguredError, startErrorMessage } from './client';
import { SignerError } from './signers';
import { SigningError } from './signing';

/** Gemensam felhantering för signeringsroutes */
export function signingErrorResponse(error: unknown): Response {
  if (error instanceof SigningError || error instanceof SignerError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof BankIdNotConfiguredError) {
    console.error('BankID is not configured:', error.message);
    return Response.json({ error: 'BankID-signering är inte konfigurerad' }, { status: 503 });
  }
  if (error instanceof BankIdError) {
    console.error('BankID error:', error.message);
    return Response.json({ error: startErrorMessage(error) }, { status: 502 });
  }
  console.error('Signing failed:', error);
  return Response.json({ error: 'Ett fel uppstod vid signering' }, { status: 500 });
}
