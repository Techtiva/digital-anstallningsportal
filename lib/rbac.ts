import type { UserRole } from '@/types/next-auth';

// Definition av vilka roller som har tillgång till olika routes
export const routePermissions: Record<string, UserRole[]> = {
  // Skyddade routes - endast vissa roller
  '/employment/new': ['SystemAdmin', 'HR', 'Chef', 'Administrator'],
  '/employment/new/step1': ['SystemAdmin', 'HR', 'Chef', 'Administrator'],
  '/employment/new/step2': ['SystemAdmin', 'HR', 'Chef', 'Administrator'],
  '/employment/new/step3': ['SystemAdmin', 'HR', 'Chef', 'Administrator'],
  '/employment/new/step4': ['SystemAdmin', 'HR', 'Chef', 'Administrator'],
  '/employment/new/review': ['SystemAdmin', 'HR', 'Chef', 'Administrator'],

  // Öppna routes - alla inloggade roller har tillgång
  '/': ['SystemAdmin', 'HR', 'Chef', 'Administrator', 'Medarbetare'],
  '/employment/list': ['SystemAdmin', 'HR', 'Chef', 'Administrator', 'Medarbetare'],
  '/employment/[id]': ['SystemAdmin', 'HR', 'Chef', 'Administrator', 'Medarbetare'],
  '/employment/[id]/edit': ['SystemAdmin', 'HR', 'Chef', 'Administrator', 'Medarbetare'],
  '/employment/[id]/edit/step1': ['SystemAdmin', 'HR', 'Chef', 'Administrator', 'Medarbetare'],
  '/employment/[id]/edit/step2': ['SystemAdmin', 'HR', 'Chef', 'Administrator', 'Medarbetare'],
  '/employment/[id]/edit/step3': ['SystemAdmin', 'HR', 'Chef', 'Administrator', 'Medarbetare'],
  '/employment/[id]/edit/step4': ['SystemAdmin', 'HR', 'Chef', 'Administrator', 'Medarbetare'],
  '/employment/[id]/edit/review': ['SystemAdmin', 'HR', 'Chef', 'Administrator', 'Medarbetare'],
  '/notifications': ['SystemAdmin', 'HR', 'Chef', 'Administrator', 'Medarbetare'],
  '/settings': ['SystemAdmin', 'HR', 'Chef', 'Administrator', 'Medarbetare'],
  '/profile': ['SystemAdmin', 'HR', 'Chef', 'Administrator', 'Medarbetare'],
  '/help': ['SystemAdmin', 'HR', 'Chef', 'Administrator', 'Medarbetare'],

  // Admin (referensdata) – SystemAdmin och HR
  '/admin': ['SystemAdmin', 'HR'],
  '/admin/[section]': ['SystemAdmin', 'HR'],
  '/admin/titles': ['SystemAdmin', 'HR'],
  '/admin/employment-types': ['SystemAdmin', 'HR'],
  '/admin/salary-types': ['SystemAdmin', 'HR'],
  '/admin/regulations': ['SystemAdmin', 'HR'],
  '/admin/leave-salary-options': ['SystemAdmin', 'HR'],
  '/admin/collective-agreements': ['SystemAdmin', 'HR'],
  '/admin/fulltime-standards': ['SystemAdmin', 'HR'],
  '/admin/temporary-employment-types': ['SystemAdmin', 'HR'],
  '/admin/salary-supplement-notes': ['SystemAdmin', 'HR'],
  '/admin/work-time-types': ['SystemAdmin', 'HR'],
  '/admin/recruitment-channels': ['SystemAdmin', 'HR'],

  // Systeminställningar – endast SystemAdmin
  '/admin/system': ['SystemAdmin'],
  '/admin/system/[section]': ['SystemAdmin'],
};

// Publika routes som inte kräver inloggning
// /sign/<token>: arbetstagarens BankID-signering, behörigheten är själva länken
// /setup: installationsguiden (skyddad av engångskoden och, efter första steget, admin-inloggning)
export const publicRoutes = ['/auth/signin', '/auth/saml', '/auth/error', '/unauthorized', '/sign/', '/setup'];

// Roller med full behörighet till ärenden och administration. Systeminställningar är bara SystemAdmin.
export const fullAccessRoles: UserRole[] = ['SystemAdmin', 'HR'];

export function hasFullAccess(role: UserRole | string | undefined): boolean {
  return fullAccessRoles.includes(role as UserRole);
}

/** Systeminställningar (inloggning, katalog, e-post, loggning) */
export function isSystemAdminRole(role: UserRole | string | undefined): boolean {
  return role === 'SystemAdmin';
}

// Roller som får skapa respektive delegera anställningsärenden
export const caseCreatorRoles: UserRole[] = ['SystemAdmin', 'HR', 'Chef', 'Administrator'];
export const caseDelegatorRoles: UserRole[] = ['SystemAdmin', 'HR', 'Chef'];

export function canCreateCasesRole(role: UserRole | string | undefined): boolean {
  return caseCreatorRoles.includes(role as UserRole);
}

// Roller som får signera anställningsärenden (som arbetsgivarens företrädare)
export const signingRoles: UserRole[] = ['SystemAdmin', 'HR', 'Chef'];

export function canSignCases(role: UserRole | undefined): boolean {
  return role !== undefined && signingRoles.includes(role);
}

// API routes som ska ignoreras av middleware
export const apiRoutes = ['/api/auth'];

/**
 * Kontrollerar om en användare har tillgång till en specifik route
 */
export function hasAccess(userRole: UserRole | undefined, pathname: string): boolean {
  // Kontrollera om det är en publik route
  if (publicRoutes.some((route) => pathname.startsWith(route))) {
    return true;
  }

  // Om användaren inte är inloggad
  if (!userRole) {
    return false;
  }

  // Kontrollera exakt matchning först
  if (routePermissions[pathname]) {
    return routePermissions[pathname].includes(userRole);
  }

  // Kontrollera dynamiska routes (t.ex. /employment/[id])
  for (const [routePattern, allowedRoles] of Object.entries(routePermissions)) {
    if (matchesPattern(pathname, routePattern)) {
      return allowedRoles.includes(userRole);
    }
  }

  // Om ingen matchning hittas, neka åtkomst som standard
  return false;
}

/**
 * Matchar en pathname mot ett route-mönster
 * Hanterar dynamiska segment som [id]
 */
function matchesPattern(pathname: string, pattern: string): boolean {
  const pathSegments = pathname.split('/').filter(Boolean);
  const patternSegments = pattern.split('/').filter(Boolean);

  if (pathSegments.length !== patternSegments.length) {
    return false;
  }

  return patternSegments.every((segment, i) => {
    // Dynamiskt segment matchar allt
    if (segment.startsWith('[') && segment.endsWith(']')) {
      return true;
    }
    return segment === pathSegments[i];
  });
}

/**
 * Kontrollerar om en route är en API-route
 */
export function isApiRoute(pathname: string): boolean {
  return apiRoutes.some((route) => pathname.startsWith(route));
}

/**
 * Kontrollerar om en route är en publik route
 */
export function isPublicRoute(pathname: string): boolean {
  return publicRoutes.some((route) => pathname.startsWith(route));
}
