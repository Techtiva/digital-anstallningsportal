/**
 * Körs en gång när en Next.js-serverinstans startar.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { installLogLevelFilter } = await import('./lib/logging');
    installLogLevelFilter();
    // Schemalagd LDAP-synk; körs bara när Användarkatalog har LDAP som källa (Redis-lås: en instans åt gången)
    const { startLdapScheduler } = await import('./lib/directory/sync');
    startLdapScheduler();
    // Schemalagd hämtning av ansvarskoder; körs bara när Ansvarskoder har API som källa
    const { startCodeScheduler } = await import('./lib/responsibility/sync');
    startCodeScheduler();
    // Entra-synk (Microsoft Graph) av telefonnummer och/eller ansvarskoder, om någon av dem har Entra som källa
    const { startEntraScheduler } = await import('./lib/entra/sync');
    startEntraScheduler();
    // Ny installation: engångskod i loggen för att skapa den första administratören
    const { getSetupState } = await import('./lib/setup/state');
    const { issueSetupCode } = await import('./lib/setup/code');
    try {
      if ((await getSetupState()).needsAdmin) await issueSetupCode();
    } catch (error) {
      console.error('Could not check setup state at startup:', error);
    }
  }
}
