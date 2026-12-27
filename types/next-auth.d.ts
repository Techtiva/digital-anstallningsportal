import 'next-auth';

export type UserRole = 'SystemAdmin' | 'HR' | 'Chef' | 'Administrator' | 'Medarbetare';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      image?: string | null;
      role: UserRole;
    };
  }

  interface User {
    id: string;
    email: string;
    name?: string | null;
    image?: string | null;
    role: UserRole;
    /** Grupper från IdP:n (SAML), för rolltilldelning vid inloggning */
    groups?: string[];
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    sub: string;
    role: UserRole;
  }
}
