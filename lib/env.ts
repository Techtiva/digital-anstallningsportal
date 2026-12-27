import { z } from 'zod';

/* eslint-disable @typescript-eslint/naming-convention */
const baseSchema = z.object({
  MARIADB_HOST: z.string().min(1, 'MARIADB_HOST is required'),
  MARIADB_USERNAME: z.string().min(1, 'MARIADB_USERNAME is required'),
  MARIADB_PASSWORD: z.string().min(1, 'MARIADB_PASSWORD is required'),
  MARIADB_DATABASE: z.string().min(1, 'MARIADB_DATABASE is required'),
  NEXTAUTH_SECRET: z.string().min(1, 'NEXTAUTH_SECRET is required'),
  NEXTAUTH_URL: z.string().url('NEXTAUTH_URL must be a valid URL'),
  AUTH_PROVIDER: z.enum(['entra', 'saml', 'oidc']).optional().default('entra'),
  AUTH_DISPLAY_NAME: z.string().min(1).optional(),
  AZURE_CLIENT_ID: z.string().min(1).optional(),
  AZURE_CLIENT_SECRET: z.string().min(1).optional(),
  AZURE_TENANT_ID: z.string().min(1).optional(),
  SAML_ENTRY_POINT: z.string().url().optional(),
  SAML_IDP_CERT: z.string().min(1).optional(),
  SAML_IDP_ISSUER: z.string().min(1).optional(),
  SAML_ISSUER: z.string().min(1).optional(),
  SAML_PRIVATE_KEY: z.string().min(1).optional(),
  SAML_PUBLIC_CERT: z.string().min(1).optional(),
  OIDC_ISSUER: z.string().url().optional(),
  OIDC_CLIENT_ID: z.string().min(1).optional(),
  OIDC_CLIENT_SECRET: z.string().min(1).optional(),
  REDIS_URL: z.string().min(1).optional().default('redis://localhost:6379'),
  // Krypterar hemligheter i systeminställningarna (minst 32 tecken). Utan den kan hemligheter inte sparas i GUI.
  SETTINGS_ENCRYPTION_KEY: z.string().min(32, 'SETTINGS_ENCRYPTION_KEY must be at least 32 characters').optional(),
  // 'env' ignorerar inloggningsinställningarna i databasen och använder env (nödutgång vid felkonfiguration)
  AUTH_SETTINGS_SOURCE: z.enum(['db', 'env']).optional().default('db'),
  PDF_SERVICE_URL: z.string().url().optional().default('http://localhost:3002'),
  // BankID RP API; default is BankID's test environment. Certificate paths are PEM files.
  BANKID_API_URL: z.string().url().optional().default('https://appapi2.test.bankid.com/rp/v6.0'),
  BANKID_CERT_PATH: z.string().min(1).optional(),
  BANKID_KEY_PATH: z.string().min(1).optional(),
  BANKID_KEY_PASSPHRASE: z.string().min(1).optional(),
  BANKID_CA_PATH: z.string().min(1).optional(),
  DB_POOL_SIZE: z.coerce.number().int().positive().optional().default(50),
  DB_QUEUE_LIMIT: z.coerce.number().int().min(0).optional().default(500),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).optional().default('info'),
  NODE_ENV: z.enum(['development', 'production', 'test']).optional().default('development'),
});

// Inloggningsvärdena (AUTH_PROVIDER, AZURE_*, SAML_*, OIDC_*) är bara startvärden för Systeminställningar >
// Inloggning; de valideras när en SystemAdmin sparar där, inte här, så att appen alltid kan starta.
const envSchema = baseSchema;
/* eslint-enable @typescript-eslint/naming-convention */

type Env = z.infer<typeof envSchema>;

function parseEnv(): Env {
  // `next build` loads server modules without runtime secrets (they are not part of the Docker image);
  // validation then happens when the server starts.
  if (process.env.NEXT_PHASE === 'phase-production-build') {
    return baseSchema.partial().parse(process.env) as Env;
  }
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Environment validation failed — check your .env.local:\n${issues}`);
  }
  return result.data;
}

export const env = parseEnv();
