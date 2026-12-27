declare namespace NodeJS {
  interface ProcessEnv {
    // System settings (GUI): encryption key for stored secrets, and emergency override to env-based sign-in
    SETTINGS_ENCRYPTION_KEY?: string;
    AUTH_SETTINGS_SOURCE?: 'db' | 'env';

    // Login method: entra (default), saml or oidc. Since system settings these only seed the GUI defaults.
    AUTH_PROVIDER?: 'entra' | 'saml' | 'oidc';
    AUTH_DISPLAY_NAME?: string;

    // Azure AD / Entra ID Configuration (AUTH_PROVIDER=entra)
    AZURE_CLIENT_ID?: string;
    AZURE_CLIENT_SECRET?: string;
    AZURE_TENANT_ID?: string;

    // SAML 2.0 Configuration (AUTH_PROVIDER=saml)
    SAML_ENTRY_POINT?: string;
    SAML_IDP_CERT?: string;
    SAML_IDP_ISSUER?: string;
    SAML_ISSUER?: string;
    SAML_PRIVATE_KEY?: string;
    SAML_PUBLIC_CERT?: string;

    // Generic OpenID Connect Configuration (AUTH_PROVIDER=oidc)
    OIDC_ISSUER?: string;
    OIDC_CLIENT_ID?: string;
    OIDC_CLIENT_SECRET?: string;

    // NextAuth Configuration
    NEXTAUTH_SECRET: string;
    NEXTAUTH_URL: string;

    // PDF service (Gotenberg), defaults to http://localhost:3002
    PDF_SERVICE_URL?: string;

    // BankID RP API (signing). Defaults to the test environment; paths point to PEM files
    BANKID_API_URL?: string;
    BANKID_CERT_PATH?: string;
    BANKID_KEY_PATH?: string;
    BANKID_KEY_PASSPHRASE?: string;
    BANKID_CA_PATH?: string;

    // MariaDB/MySQL Configuration
    MARIADB_HOST: string;
    MARIADB_USERNAME: string;
    MARIADB_PASSWORD: string;
    MARIADB_DATABASE: string;

    // Node Environment
    NODE_ENV: 'development' | 'production' | 'test';
  }
}
