/** Skatteverkets adresser per miljö. Klientsäker: visas som platshållare i inställningarna. */
export const NAVET_URLS = {
  test: {
    token: 'https://sysorgoauth2.test.skatteverket.se/oauth2/v1/sysorg/token',
    api: 'https://api.test.skatteverket.se',
  },
  production: {
    token: 'https://sysorgoauth2.skatteverket.se/oauth2/v1/sysorg/token',
    api: 'https://api.skatteverket.se',
  },
} as const;
