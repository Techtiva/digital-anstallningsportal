import { randomUUID } from 'crypto';
import AzureADProvider from 'next-auth/providers/azure-ad';
import CredentialsProvider from 'next-auth/providers/credentials';
import type { UserRole } from '@/types/next-auth';
import { verifyPassword } from './auth/password';
import { checkRateLimit } from './cache';
import {
  getUserByAzureId,
  getUserByEmail,
  getUserById,
  createUser,
  updateUser,
  getRoleIdByName,
  setUserRole,
  linkLoginIdentity,
} from './db';
import { resolveRole } from './directory/roles';
import { SAML_HANDOFF_COOKIE, consumeHandoff } from './saml';
import { providerIds, type AuthSettings, type ProviderId } from './settings/schema';
import { getSettings } from './settings/store';
import { getSetupState } from './setup/state';
import type { Account, NextAuthOptions, Profile } from 'next-auth';
import type { Provider } from 'next-auth/providers/index';

/**
 * Inloggningen konfigureras i Systeminställningar > Inloggning. Inställningarna läses per anrop
 * (cachade), så en ändrad metod gäller direkt utan omstart.
 */

/** next-auths provider-id för varje metod i inställningarna */
export const nextAuthProviderId: Record<ProviderId, string> = { entra: 'azure-ad', saml: 'saml', oidc: 'oidc' };

function readCookie(header: string | undefined, name: string): string | undefined {
  return header
    ?.split(';')
    .map((part) => part.trim().split('='))
    .find(([key]) => key === name)?.[1];
}

/**
 * Lokala konton (e-post + lösenord): bara medan installationen pågår och i testläge.
 * Begränsat antal försök per adress och klient-IP.
 */
function localProvider(): Provider {
  return CredentialsProvider({
    id: 'local',
    name: 'Användarnamn och lösenord',
    credentials: { email: { type: 'email' }, password: { type: 'password' } },
    async authorize(credentials, req) {
      const email = credentials?.email?.trim().toLowerCase() ?? '';
      const password = credentials?.password ?? '';
      if (!email || !password) return null;
      const forwarded = (req.headers?.['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ?? 'unknown';
      if (!(await checkRateLimit(`local-login:${forwarded}:${email}`, 10, 15 * 60_000))) {
        console.warn(`Too many local sign-in attempts for ${email}`);
        return null;
      }
      const user = await getUserByEmail(email);
      if (!user || user.disabled || !(await verifyPassword(password, user.password_hash as string | null))) return null;
      return { id: user.id as string, email: user.email as string, name: user.name as string, role: user.role_name as UserRole };
    },
  });
}

function buildProviders(s: AuthSettings, localLogin: boolean): Provider[] {
  const providers: Provider[] = localLogin ? [localProvider()] : [];

  if (s.entra.enabled) {
    providers.push(
      AzureADProvider({
        clientId: s.entra.clientId,
        clientSecret: s.entra.clientSecret,
        tenantId: s.entra.tenantId,
        name: s.entra.displayName,
        authorization: { params: { scope: 'openid profile email User.Read' } },
      })
    );
  }

  if (s.saml.enabled) {
    // SAML-svaret valideras i /api/auth/saml/acs; här löses den engångsnyckel in som ACS satte i en cookie
    providers.push(
      CredentialsProvider({
        id: 'saml',
        name: s.saml.displayName,
        credentials: {},
        async authorize(_credentials, req) {
          const handoffId = readCookie(req.headers?.cookie as string | undefined, SAML_HANDOFF_COOKIE);
          const identity = handoffId ? await consumeHandoff(decodeURIComponent(handoffId)) : null;
          if (!identity) return null;
          return {
            id: identity.nameID,
            email: identity.email,
            name: identity.name,
            role: 'Medarbetare' as UserRole,
            groups: identity.groups,
          };
        },
      })
    );
  }

  if (s.oidc.enabled) {
    providers.push({
      id: 'oidc',
      name: s.oidc.displayName,
      type: 'oauth',
      wellKnown: `${s.oidc.issuer.replace(/\/$/, '')}/.well-known/openid-configuration`,
      clientId: s.oidc.clientId,
      clientSecret: s.oidc.clientSecret,
      authorization: { params: { scope: s.oidc.scopes || 'openid profile email' } },
      idToken: true,
      checks: ['pkce', 'state'],
      profile(profile: Record<string, unknown>) {
        // Overifierade e-postadresser används inte, eftersom e-post kan kopplas till befintliga konton
        const email = profile.email_verified === false ? null : (profile.email as string | undefined);
        return {
          id: profile.sub as string,
          email: email ?? '',
          name: (profile.name ?? profile.preferred_username ?? email ?? null) as string | null,
          image: (profile.picture as string | undefined) ?? null,
          role: 'Medarbetare' as UserRole,
        };
      },
    });
  }

  return providers;
}

/** Aktiva inloggningsmetoder för inloggningssidan, den förvalda först */
export async function getSignInMethods(): Promise<{ id: ProviderId; providerId: string; displayName: string; isDefault: boolean }[]> {
  const s = await getSettings('auth');
  return providerIds
    .filter((id) => s[id].enabled)
    .map((id) => ({ id, providerId: nextAuthProviderId[id], displayName: s[id].displayName, isDefault: id === s.defaultProvider }))
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
}

// Entra-användare lagras med sitt rena objekt-ID (som tidigare), övriga med providerprefix i azure_id
function externalId(account: Account): string {
  return account.provider === 'azure-ad' ? account.providerAccountId : `${account.provider}:${account.providerAccountId}`;
}

// SAML/OIDC kopplas till befintlig användare via e-post om ID saknas, t.ex. användare som tidigare loggat in via Entra.
// För Entra, där e-postanspråket inte är tillförlitligt i alla tenants, bara till konton som katalogen
// (LDAP/SCIM) har skapat: där kommer adressen från katalogen och kontot väntar på sin första inloggning.
async function findUser(account: Account, email: string | null | undefined) {
  // Lokalt konto: authorize har redan verifierat lösenordet för just detta id
  if (account.provider === 'local') return getUserById(account.providerAccountId);
  const user = await getUserByAzureId(externalId(account));
  if (user || !email) return user;
  const byEmail = await getUserByEmail(email);
  // ...och till det lokala admin-kontot från installationsguiden, som byter till SSO i produktion
  if (account.provider === 'azure-ad' && !['ldap', 'scim', 'local'].includes(byEmail?.source as string)) return null;
  return byEmail;
}

/**
 * Grupperna från IdP:n, eller undefined om den inte skickar något gruppanspråk alls
 * (då rörs inte rollen; annars skulle en IdP utan gruppkonfiguration nedgradera alla).
 */
function groupsFromLogin(account: Account, user: { groups?: string[] }, profile: Profile | undefined, s: AuthSettings): string[] | undefined {
  if (account.provider === 'saml') return user.groups;
  const claim = account.provider === 'azure-ad' ? s.entra.groupsClaim : s.oidc.groupsClaim;
  const value = (profile as Record<string, unknown> | undefined)?.[claim];
  if (value === undefined) return undefined;
  return (Array.isArray(value) ? value : [value]).filter((g): g is string => typeof g === 'string');
}

const callbacks: NextAuthOptions['callbacks'] = {
  async signIn({ user, account, profile }) {
    if (!account || !user.email) return false;

    try {
      const groups = groupsFromLogin(account, user, profile, await getSettings('auth'));
      const mapped = groups ? await resolveRole(groups) : null;
      let dbUser = await findUser(account, user.email);

      if (!dbUser) {
        // Ny användare: roll från grupper, annars standardrollen
        const roleId = mapped?.id ?? (await getRoleIdByName((await getSettings('roles')).defaultRole)) ?? (await getRoleIdByName('Medarbetare'));
        if (!roleId) {
          console.error('No default role found in database');
          return false;
        }
        await createUser({
          id: randomUUID(),
          email: user.email,
          name: user.name ?? '',
          azureId: externalId(account),
          roleId,
          image: user.image ?? undefined,
        });
        dbUser = await findUser(account, user.email);
      } else {
        if (dbUser.disabled) {
          console.warn(`Sign-in denied for disabled account ${dbUser.email}`);
          return false;
        }
        // Konto från katalogen (LDAP/SCIM) som loggar in första gången: koppla inloggningsidentiteten
        if (!dbUser.azure_id && account.provider !== 'local') await linkLoginIdentity(dbUser.id, externalId(account));
        // Uppdatera befintlig användare med senaste info från identitetsleverantören
        await updateUser(dbUser.id, {
          name: user.name ?? dbUser.name,
          email: user.email,
          image: user.image ?? dbUser.image,
        });
        if (mapped && dbUser.role_source === 'groups' && mapped.id !== dbUser.role_id) {
          await setUserRole(dbUser.id, mapped.id);
          console.warn(`Role of ${dbUser.email} set to ${mapped.name} from groups`);
        }
      }

      return true;
    } catch (error) {
      console.error('Error in signIn callback:', error);
      return false;
    }
  },

  async session({ session, token }) {
    if (token && session.user) {
      session.user.id = token.sub as string;
      session.user.role = token.role as UserRole;
    }
    return session;
  },

  async jwt({ token, account, user }) {
    if (account) {
      const dbUser = await findUser(account, user?.email);

      if (dbUser) {
        token.sub = dbUser.id;
        token.role = dbUser.role_name;
      }
    }
    return token;
  },
};

export async function getAuthOptions(): Promise<NextAuthOptions> {
  return {
    providers: buildProviders(await getSettings('auth'), (await getSetupState()).localLogin),
    callbacks,
    pages: {
      signIn: '/auth/signin',
      error: '/auth/error',
    },
    session: {
      strategy: 'jwt',
      maxAge: 8 * 60 * 60, // 8 hours — short enough to limit exposure of a stolen token
      updateAge: 60 * 60, // Refresh token on each request if older than 1 hour
    },
    secret: process.env.NEXTAUTH_SECRET,
  };
}
