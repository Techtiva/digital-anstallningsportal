/** LDAP-fel som användaren kan agera på (fel lösenord, fel värd, ogiltigt DN) */
export function ldapErrorMessage(error: unknown): string {
  const e = error as { message?: string; code?: number | string };
  const code = e.code;
  if (code === 49) return 'Inloggningen mot katalogen misslyckades (bind-DN eller lösenord)';
  if (code === 32) return 'Bas-DN eller OU finns inte i katalogen';
  if (code === 'ECONNREFUSED' || code === 'ENOTFOUND') return `Kunde inte ansluta till katalogen (${String(code)})`;
  return e.message ?? String(error);
}
