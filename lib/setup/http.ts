import { getSignInMethods } from '@/lib/auth';

/** Om minst en SSO-metod (Entra, SAML, OIDC) är aktiv; krävs för produktionsläge */
export async function ssoConfigured(): Promise<boolean> {
  return (await getSignInMethods()).length > 0;
}

export const SSO_REQUIRED_MESSAGE =
  'Produktionsläge kräver minst en aktiv inloggningsmetod (Entra, SAML eller OIDC). Lokala konton stängs av i produktion; administratören loggar sedan in via SSO med samma e-postadress.';
