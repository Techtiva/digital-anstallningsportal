import { z } from 'zod';
import { env } from '@/lib/env';

/**
 * Systeminställningarnas format per område. Standardvärden gäller tills en SystemAdmin sparat;
 * för inloggning och loggning hämtas de från dagens env-variabler, så en befintlig installation
 * fortsätter fungera oförändrad.
 */

export const logLevels = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const;
export type LogLevel = (typeof logLevels)[number];

export const loggingSchema = z.object({
  level: z.enum(logLevels).default('info'),
});

export const smtpSchema = z.object({
  enabled: z.boolean().default(false),
  host: z.string().trim().default(''),
  port: z.coerce.number().int().min(1).max(65535).default(587),
  /** none: okrypterat, starttls: uppgraderas (oftast 587), tls: krypterat från start (oftast 465) */
  security: z.enum(['none', 'starttls', 'tls']).default('starttls'),
  username: z.string().trim().default(''),
  password: z.string().default(''),
  fromAddress: z.string().trim().default(''),
  fromName: z.string().trim().default(''),
});

export const providerIds = ['entra', 'saml', 'oidc'] as const;
export type ProviderId = (typeof providerIds)[number];

export const authSchema = z.object({
  defaultProvider: z.enum(providerIds).default('entra'),
  entra: z
    .object({
      enabled: z.boolean().default(false),
      displayName: z.string().trim().default(''),
      tenantId: z.string().trim().default(''),
      clientId: z.string().trim().default(''),
      clientSecret: z.string().default(''),
      /** Anspråket med gruppernas objekt-id (kräver "groups claim" i Entra-appregistreringen) */
      groupsClaim: z.string().trim().default(''),
    })
    .prefault({}),
  saml: z
    .object({
      enabled: z.boolean().default(false),
      displayName: z.string().trim().default(''),
      entryPoint: z.string().trim().default(''),
      idpIssuer: z.string().trim().default(''),
      /** IdP:ns signeringscertifikat, PEM eller base64 utan rubriker */
      idpCert: z.string().trim().default(''),
      /** Tomt: <NEXTAUTH_URL>/api/auth/saml/metadata */
      spEntityId: z.string().trim().default(''),
      /** Valfritt: signera AuthnRequests */
      signingKey: z.string().default(''),
      signingCert: z.string().trim().default(''),
      /** Kommaseparerade attributnamn; första som finns används */
      attrEmail: z.string().trim().default(''),
      attrFirstName: z.string().trim().default(''),
      attrLastName: z.string().trim().default(''),
      attrDisplayName: z.string().trim().default(''),
      attrGroups: z.string().trim().default(''),
    })
    .prefault({}),
  oidc: z
    .object({
      enabled: z.boolean().default(false),
      displayName: z.string().trim().default(''),
      issuer: z.string().trim().default(''),
      clientId: z.string().trim().default(''),
      clientSecret: z.string().default(''),
      scopes: z.string().trim().default(''),
      groupsClaim: z.string().trim().default(''),
    })
    .prefault({}),
});

const dnList = z.array(z.string().trim().min(1)).default([]);

export const directorySchema = z.object({
  /** Vad som håller konton uppdaterade: ingenting (bara inloggning), LDAP-synk eller SCIM */
  lifecycle: z.enum(['none', 'ldap', 'scim']).default('none'),
  ldap: z
    .object({
      url: z.string().trim().default(''),
      startTls: z.boolean().default(false),
      insecureSkipVerify: z.boolean().default(false),
      /** PEM för en egen CA (ldaps/StartTLS) */
      caCert: z.string().trim().default(''),
      bindDn: z.string().trim().default(''),
      bindPassword: z.string().default(''),
      baseDn: z.string().trim().default(''),
      userFilter: z.string().trim().default(''),
      usernameAttr: z.string().trim().default(''),
      emailAttr: z.string().trim().default(''),
      /** Kommaseparerade; första som finns används */
      nameAttr: z.string().trim().default(''),
      /** Stabilt id: entryUUID (OpenLDAP) eller objectGUID (Active Directory) */
      guidAttr: z.string().trim().default(''),
      /** Personnummer (krävs för att chefen ska kunna signera med BankID); tomt: synkas inte */
      personalNumberAttr: z.string().trim().default(''),
      /** Gruppmedlemskap på användaren, t.ex. memberOf (AD); tomt: används inte */
      memberOfAttr: z.string().trim().default(''),
      /** Gruppsökning (alternativ/komplement till memberOf); tomt: används inte */
      groupBaseDn: z.string().trim().default(''),
      groupFilter: z.string().trim().default(''),
      sync: z
        .object({
          intervalMinutes: z.coerce.number().int().min(5).max(1440).default(60),
          /** ous: alla användare under userOUs (eller baseDn); groups: medlemmar i userGroups */
          mode: z.enum(['ous', 'groups']).default('ous'),
          userOUs: dnList,
          userGroups: dnList,
          /** Konto som inte längre finns i katalogen: inget, inaktivera eller ta bort efter missingDays */
          missingAction: z.enum(['none', 'disable', 'delete']).default('disable'),
          missingDays: z.coerce.number().int().min(0).max(365).default(7),
        })
        .prefault({}),
    })
    .prefault({}),
  scim: z
    .object({
      /** Vad SCIM DELETE gör: inaktivera (rekommenderas, behåller historik) eller ta bort */
      deprovision: z.enum(['disable', 'delete']).default('disable'),
      /**
       * SCIM-attribut med personnumret, som fullständig sökväg (schema-URN:attribut) eller ett
       * kärnattribut; tomt: synkas inte
       */
      personalNumberAttr: z.string().trim().default(''),
    })
    .prefault({}),
});

/**
 * Skatteverkets "Folkbokföringsuppgifter för offentliga aktörer" (Navet, REST v3). Avstängt:
 * arbetstagarens personuppgifter fylls i för hand.
 */
export const navetSchema = z.object({
  enabled: z.boolean().default(false),
  /** Skatteverkets test- eller produktionsmiljö (oberoende av om tjänsten själv är i testläge) */
  environment: z.enum(['test', 'production']).default('test'),
  /** Kundens organisationsnummer, 12 siffror (16 + tio siffror) */
  organisationsnummer: z.string().trim().default(''),
  /** Beställningsidentitet hos Navet, t.ex. 00000236-FO01-0001 */
  bestallningsidentitet: z.string().trim().default(''),
  /** OAuth2-klienten (första delen av API-nycklarna) */
  oauthClientId: z.string().trim().default(''),
  oauthClientSecret: z.string().default(''),
  /** API-gatewayens klient (andra delen av API-nycklarna) */
  apiClientId: z.string().trim().default(''),
  apiClientSecret: z.string().default(''),
  /** Organisationscertifikatet (PEM) som token-anropet görs med */
  certificate: z.string().trim().default(''),
  privateKey: z.string().default(''),
  privateKeyPassphrase: z.string().default(''),
  /** Tomt: Skatteverkets adress för vald miljö */
  tokenUrl: z.string().trim().default(''),
  apiBaseUrl: z.string().trim().default(''),
});
export type NavetSettings = z.infer<typeof navetSchema>;

const navetSaveSchema = navetSchema.superRefine((s, ctx) => {
  if (!s.enabled) return;
  const need = (field: keyof NavetSettings, message = 'Obligatoriskt när uppslag är på') => {
    if (!s[field]) ctx.addIssue({ code: 'custom', path: [field], message });
  };
  if (!/^\d{12}$/.test(s.organisationsnummer)) {
    ctx.addIssue({ code: 'custom', path: ['organisationsnummer'], message: 'Ange 12 siffror, t.ex. 162120000000' });
  }
  if (!/^\d{8}-FO\d{2}-\d{4}$/.test(s.bestallningsidentitet)) {
    ctx.addIssue({ code: 'custom', path: ['bestallningsidentitet'], message: 'Format: 00000000-FO00-0000' });
  }
  need('oauthClientId');
  need('oauthClientSecret');
  need('apiClientId');
  need('apiClientSecret');
  need('certificate', 'Organisationscertifikatet krävs av Skatteverkets token-tjänst');
  need('privateKey', 'Certifikatets privata nyckel krävs');
  // Okrypterat bara mot en lokal ersättare i testmiljön, aldrig i produktion
  for (const field of ['tokenUrl', 'apiBaseUrl'] as const) {
    const url = s[field];
    if (url && !(url.startsWith('https://') || (s.environment === 'test' && url.startsWith('http://')))) {
      ctx.addIssue({ code: 'custom', path: [field], message: 'Adressen måste börja med https://' });
    }
  }
});

/**
 * Var chefernas ansvarskoder kommer ifrån: inlagda för hand (none), ett attribut på användaren i
 * LDAP (synkas med användarsynken) eller ett API som tjänsten hämtar från (se public/openapi/ansvarskoder-v1.yaml).
 */
export const responsibilityCodesSchema = z.object({
  source: z.enum(['none', 'ldap', 'api', 'entra']).default('none'),
  /** Attribut på användaren i Entra (Microsoft Graph), t.ex. department, employeeOrgData.costCenter,
   *  onPremisesExtensionAttributes.extensionAttribute1 eller en katalogutökning (extension_<app>_<namn>) */
  entra: z
    .object({
      attribute: z.string().trim().default(''),
      /** Skiljer flera koder åt när attributet är en sträng, t.ex. "4000;IT,4100;Support" */
      listSeparator: z.string().default(''),
      /** Skiljer koden från namnet */
      separator: z.string().default(''),
    })
    .prefault({}),
  ldap: z
    .object({
      /** Flervärt attribut på användaren, ett värde per kod: "4000" eller "4000;IT-avdelningen" */
      attribute: z.string().trim().default(''),
      /** Skiljer koden från namnet i attributvärdet */
      separator: z.string().default(''),
    })
    .prefault({}),
  api: z
    .object({
      /** Adressen som returnerar alla chefers ansvarskoder (GET) */
      url: z.string().trim().default(''),
      auth: z.enum(['apiKey', 'oauth2']).default('apiKey'),
      apiKeyHeader: z.string().trim().default(''),
      apiKey: z.string().default(''),
      tokenUrl: z.string().trim().default(''),
      clientId: z.string().trim().default(''),
      clientSecret: z.string().default(''),
      scope: z.string().trim().default(''),
      /** PEM för en egen CA, om API:t har ett internt certifikat */
      caCert: z.string().trim().default(''),
      intervalMinutes: z.coerce.number().int().min(5).max(1440).default(60),
    })
    .prefault({}),
});
export type ResponsibilityCodeSettings = z.infer<typeof responsibilityCodesSchema>;

/** Användarnas telefonnummer (visas som rekryterarens/chefens telefon) */
export const attributeSyncSchema = z.object({
  phone: z
    .object({
      source: z.enum(['none', 'ldap', 'entra']).default('none'),
      /** Kommaseparerade; första som finns används */
      ldapAttribute: z.string().trim().default(''),
      entraAttribute: z.enum(['businessPhones', 'mobilePhone']).default('businessPhones'),
    })
    .prefault({}),
});
export type AttributeSyncSettings = z.infer<typeof attributeSyncSchema>;

/** Den gemensamma Entra-synken (Microsoft Graph) av telefonnummer och/eller ansvarskoder */
export const entraSyncSchema = z.object({
  intervalMinutes: z.coerce.number().int().min(5).max(1440).default(60),
});
export type EntraSyncSettings = z.infer<typeof entraSyncSchema>;

const responsibilityCodesSaveSchema = responsibilityCodesSchema.superRefine((s, ctx) => {
  if (s.source !== 'api') return;
  // Svaret innehåller personnummer: alltid krypterat
  if (!s.api.url.startsWith('https://')) {
    ctx.addIssue({ code: 'custom', path: ['api', 'url'], message: 'Ange adressen med https://' });
  }
  if (s.api.auth === 'apiKey' && !s.api.apiKey) {
    ctx.addIssue({ code: 'custom', path: ['api', 'apiKey'], message: 'Ange API-nyckeln' });
  }
  if (s.api.auth === 'oauth2') {
    if (!s.api.tokenUrl.startsWith('https://')) {
      ctx.addIssue({ code: 'custom', path: ['api', 'tokenUrl'], message: 'Ange token-adressen med https://' });
    }
    if (!s.api.clientId) ctx.addIssue({ code: 'custom', path: ['api', 'clientId'], message: 'Obligatoriskt' });
    if (!s.api.clientSecret) ctx.addIssue({ code: 'custom', path: ['api', 'clientSecret'], message: 'Obligatoriskt' });
  }
});

/**
 * Inledningen i BankID-appen när chef respektive arbetstagare signerar. Tomt: standardtexten.
 * Platshållare: {namn}, {befattning}, {enhet}, {anställningsform}, {startdatum}, {ärende}.
 */
export const signingTextSchema = z.object({
  managerText: z.string().trim().max(1000).default(''),
  employeeText: z.string().trim().max(1000).default(''),
});
export type SigningTextSettings = z.infer<typeof signingTextSchema>;

const hexColor = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, 'Ange en färg som #RRGGBB');

export const brandingSchema = z.object({
  /** Tjänstens namn (appbar, inloggning, flikens titel); tomt: standardnamnet */
  appName: z.string().trim().max(60).default(''),
  /** Undertext under namnet; tomt: standardtexten */
  tagline: z.string().trim().max(80).default(''),
  /** Huvudfärg (appbar, knappar, länkar) */
  primaryColor: hexColor.default('#1b4d7a'),
  /** Accentfärg (loggans sol, markeringar) */
  secondaryColor: hexColor.default('#f2a33a'),
});

export const setupSchema = z.object({
  /** Installationsguiden är klar */
  completed: z.boolean().default(false),
  /** test: lokala konton, testdata, manuella användare. production: bara SSO */
  mode: z.enum(['test', 'production']).default('production'),
  completedAt: z.string().default(''),
});

export const rolesSchema = z.object({
  /** Roll för konton som inte matchar någon grupp */
  defaultRole: z.string().trim().default('Medarbetare'),
});

export type LoggingSettings = z.infer<typeof loggingSchema>;
export type RolesSettings = z.infer<typeof rolesSchema>;
export type DirectorySettings = z.infer<typeof directorySchema>;
export type SetupSettings = z.infer<typeof setupSchema>;
export type BrandingSettings = z.infer<typeof brandingSchema>;

const directorySaveSchema = directorySchema.superRefine((s, ctx) => {
  if (s.lifecycle !== 'ldap') return;
  if (!/^ldaps?:\/\//.test(s.ldap.url)) ctx.addIssue({ code: 'custom', path: ['ldap', 'url'], message: 'Ange ldap://värd:389 eller ldaps://värd:636' });
  if (!s.ldap.baseDn) ctx.addIssue({ code: 'custom', path: ['ldap', 'baseDn'], message: 'Ange bas-DN' });
  if (s.ldap.sync.mode === 'groups' && s.ldap.sync.userGroups.length === 0) {
    ctx.addIssue({ code: 'custom', path: ['ldap', 'sync', 'userGroups'], message: 'Ange minst en grupp' });
  }
  if (!s.ldap.memberOfAttr && !s.ldap.groupBaseDn) {
    ctx.addIssue({ code: 'custom', path: ['ldap', 'groupBaseDn'], message: 'Ange gruppattribut eller bas-DN för grupper, annars kan roller inte sättas' });
  }
});
export type SmtpSettings = z.infer<typeof smtpSchema>;
export type AuthSettings = z.infer<typeof authSchema>;

/** Strängare regler när en SystemAdmin sparar (inte vid läsning, så att gamla värden aldrig låser appen). */
const smtpSaveSchema = smtpSchema.superRefine((s, ctx) => {
  if (!s.enabled) return;
  if (!s.host) ctx.addIssue({ code: 'custom', path: ['host'], message: 'Ange SMTP-server' });
  if (!z.email().safeParse(s.fromAddress).success) {
    ctx.addIssue({ code: 'custom', path: ['fromAddress'], message: 'Ange en giltig avsändaradress' });
  }
});

const authSaveSchema = authSchema.superRefine((s, ctx) => {
  const enabled = providerIds.filter((id) => s[id].enabled);
  if (enabled.length === 0) {
    ctx.addIssue({ code: 'custom', path: ['defaultProvider'], message: 'Minst en inloggningsmetod måste vara aktiv' });
  }
  if (!s[s.defaultProvider].enabled) {
    ctx.addIssue({ code: 'custom', path: ['defaultProvider'], message: 'Förvald metod måste vara aktiv' });
  }
  const need = (id: ProviderId, fields: string[]) => {
    if (!s[id].enabled) return;
    for (const f of fields) {
      if (!(s[id] as Record<string, unknown>)[f]) {
        ctx.addIssue({ code: 'custom', path: [id, f], message: 'Obligatoriskt när metoden är aktiv' });
      }
    }
  };
  need('entra', ['tenantId', 'clientId', 'clientSecret']);
  need('saml', ['entryPoint', 'idpCert']);
  need('oidc', ['issuer', 'clientId', 'clientSecret']);
  if (Boolean(s.saml.signingKey) !== Boolean(s.saml.signingCert)) {
    ctx.addIssue({ code: 'custom', path: ['saml', 'signingCert'], message: 'Signeringsnyckel och certifikat anges tillsammans' });
  }
});

/** Standardvärden från dagens env (före systeminställningarna) */
function authFromEnv(): unknown {
  const provider = env.AUTH_PROVIDER;
  return {
    defaultProvider: provider,
    entra: {
      enabled: provider === 'entra' && Boolean(env.AZURE_CLIENT_ID),
      displayName: provider === 'entra' ? (env.AUTH_DISPLAY_NAME ?? '') : '',
      tenantId: env.AZURE_TENANT_ID ?? '',
      clientId: env.AZURE_CLIENT_ID ?? '',
      clientSecret: env.AZURE_CLIENT_SECRET ?? '',
    },
    saml: {
      enabled: provider === 'saml' && Boolean(env.SAML_ENTRY_POINT),
      displayName: provider === 'saml' ? (env.AUTH_DISPLAY_NAME ?? '') : '',
      entryPoint: env.SAML_ENTRY_POINT ?? '',
      idpIssuer: env.SAML_IDP_ISSUER ?? '',
      idpCert: env.SAML_IDP_CERT ?? '',
      spEntityId: env.SAML_ISSUER ?? '',
      signingKey: env.SAML_PRIVATE_KEY ?? '',
      signingCert: env.SAML_PUBLIC_CERT ?? '',
    },
    oidc: {
      enabled: provider === 'oidc' && Boolean(env.OIDC_ISSUER),
      displayName: provider === 'oidc' ? (env.AUTH_DISPLAY_NAME ?? '') : '',
      issuer: env.OIDC_ISSUER ?? '',
      clientId: env.OIDC_CLIENT_ID ?? '',
      clientSecret: env.OIDC_CLIENT_SECRET ?? '',
    },
  };
}

/**
 * Reservvärden för textfält som lämnats tomma. Fälten sparas och visas tomma (GUI visar reservvärdet
 * som platshållare); servern använder reservvärdet. Nycklar är sökvägar med punktnotation.
 */
/* eslint-disable @typescript-eslint/naming-convention -- nycklarna är sökvägar (sektion.fält) */
export const fallbacks: Record<string, Record<string, string>> = {
  auth: {
    'entra.displayName': 'Microsoft',
    'entra.groupsClaim': 'groups',
    'saml.displayName': 'SSO',
    'saml.attrEmail': 'email,mail',
    'saml.attrFirstName': 'firstName,givenName',
    'saml.attrLastName': 'lastName,surname,sn',
    'saml.attrDisplayName': 'displayName,name,cn',
    'saml.attrGroups': 'Role,groups,memberOf',
    'oidc.displayName': 'SSO',
    'oidc.scopes': 'openid profile email',
    'oidc.groupsClaim': 'groups',
  },
  smtp: {
    fromName: 'Digital anställningsportal',
  },
  branding: {
    appName: 'Digital anställningsportal',
  },
  signing: {
    managerText: 'Jag godkänner som arbetsgivarens företrädare anställningen av *{namn}* som {befattning} enligt villkoren nedan.',
    employeeText: 'Jag, *{namn}*, accepterar anställningen som {befattning} enligt villkoren nedan.',
  },
  attributeSync: {
    'phone.ldapAttribute': 'telephoneNumber,mobile',
  },
  responsibilityCodes: {
    'entra.attribute': 'department',
    'entra.listSeparator': ',',
    'entra.separator': ';',
    'ldap.attribute': 'departmentNumber',
    'ldap.separator': ';',
    'api.apiKeyHeader': 'X-API-Key',
  },
  directory: {
    'ldap.userFilter': '(&(objectClass=person)(mail=*))',
    'ldap.usernameAttr': 'uid',
    'ldap.emailAttr': 'mail',
    'ldap.nameAttr': 'displayName,cn',
    'ldap.guidAttr': 'entryUUID',
    'ldap.groupFilter': '(|(objectClass=groupOfNames)(objectClass=groupOfUniqueNames)(objectClass=group))',
  },
};
/* eslint-enable @typescript-eslint/naming-convention */

export const sections = {
  logging: { schema: loggingSchema, saveSchema: loggingSchema, secrets: [] as string[], fromEnv: () => ({ level: env.LOG_LEVEL }) },
  smtp: { schema: smtpSchema, saveSchema: smtpSaveSchema, secrets: ['password'], fromEnv: () => ({}) },
  roles: { schema: rolesSchema, saveSchema: rolesSchema, secrets: [] as string[], fromEnv: () => ({}) },
  entraSync: { schema: entraSyncSchema, saveSchema: entraSyncSchema, secrets: [] as string[], fromEnv: () => ({}) },
  attributeSync: { schema: attributeSyncSchema, saveSchema: attributeSyncSchema, secrets: [] as string[], fromEnv: () => ({}) },
  signing: { schema: signingTextSchema, saveSchema: signingTextSchema, secrets: [] as string[], fromEnv: () => ({}) },
  responsibilityCodes: {
    schema: responsibilityCodesSchema,
    saveSchema: responsibilityCodesSaveSchema,
    secrets: ['api.apiKey', 'api.clientSecret'],
    fromEnv: () => ({}),
  },
  navet: {
    schema: navetSchema,
    saveSchema: navetSaveSchema,
    secrets: ['oauthClientSecret', 'apiClientSecret', 'privateKey', 'privateKeyPassphrase'],
    fromEnv: () => ({}),
  },
  branding: { schema: brandingSchema, saveSchema: brandingSchema, secrets: [] as string[], fromEnv: () => ({}) },
  // Ändras bara via installationsguiden och sidan Miljö, inte via det generella inställnings-API:t
  setup: { schema: setupSchema, saveSchema: setupSchema, secrets: [] as string[], fromEnv: () => ({}) },
  directory: { schema: directorySchema, saveSchema: directorySaveSchema, secrets: ['ldap.bindPassword'], fromEnv: () => ({}) },
  auth: {
    schema: authSchema,
    saveSchema: authSaveSchema,
    secrets: ['entra.clientSecret', 'saml.signingKey', 'oidc.clientSecret'],
    fromEnv: authFromEnv,
  },
};

export type SectionName = keyof typeof sections;
export type SectionValue<S extends SectionName> = z.infer<(typeof sections)[S]['schema']>;

export function isSectionName(name: string): name is SectionName {
  return Object.hasOwn(sections, name);
}

/** Områden som får läsas och sparas via /api/admin/system/settings/[section] */
export function isEditableSection(name: string): name is Exclude<SectionName, 'setup'> {
  return isSectionName(name) && name !== 'setup';
}
