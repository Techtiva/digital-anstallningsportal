import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { checkRateLimit } from '@/lib/cache';
import { caseCreatorRoles, caseDelegatorRoles, signingRoles } from '@/lib/rbac';
import type { UserRole } from '@/types/next-auth';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name?: string | null;
  role: UserRole;
}

/**
 * Hämtar och validerar användarens session från JWT token
 */
export async function getAuthenticatedUser(req: NextRequest): Promise<AuthenticatedUser | null> {
  try {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET,
    });

    if (!token?.sub || !token.role) {
      return null;
    }

    return {
      id: token.sub as string,
      email: token.email as string,
      name: token.name as string | null,
      role: token.role as UserRole,
    };
  } catch (error) {
    console.error('Error getting authenticated user:', error);
    return null;
  }
}

/**
 * Kontrollerar om användaren har någon av de angivna rollerna
 */
export function hasRole(user: AuthenticatedUser, roles: UserRole[]): boolean {
  return roles.includes(user.role);
}

/**
 * Kontrollerar om användaren är SystemAdmin
 */
export function isSystemAdmin(user: AuthenticatedUser): boolean {
  return user.role === 'SystemAdmin';
}

/**
 * Kontrollerar om användaren får skapa ärenden (SystemAdmin, HR, Chef, Administrator)
 */
export function canCreateCases(user: AuthenticatedUser): boolean {
  return hasRole(user, caseCreatorRoles);
}

/**
 * Kontrollerar om användaren får signera ärenden (SystemAdmin, HR eller Chef)
 */
export function canSignCases(user: AuthenticatedUser): boolean {
  return hasRole(user, signingRoles);
}

/**
 * Kontrollerar om användaren kan delegera ärenden
 */
export function canDelegateCases(user: AuthenticatedUser): boolean {
  return hasRole(user, caseDelegatorRoles);
}

/**
 * API Response helpers
 */
export function unauthorized(message = 'Unauthorized') {
  return Response.json({ error: message }, { status: 401 });
}

export function forbidden(message = 'Forbidden') {
  return Response.json({ error: message }, { status: 403 });
}

export function badRequest(message: string) {
  return Response.json({ error: message }, { status: 400 });
}

export function notFound(message = 'Not found') {
  return Response.json({ error: message }, { status: 404 });
}

export function serverError(message = 'Internal server error') {
  return Response.json({ error: message }, { status: 500 });
}

export function success<T>(data: T, status = 200) {
  return Response.json(data, { status });
}

export function tooManyRequests(message = 'Too many requests') {
  const headers = new Headers();
  // eslint-disable-next-line @typescript-eslint/naming-convention
  headers.set('Retry-After', '60');
  return Response.json({ error: message }, { status: 429, headers });
}

/**
 * Check rate limit for a user and return a 429 response if exceeded.
 * Returns null if the request is allowed.
 */
export async function applyRateLimit(
  userId: string,
  maxRequests = 300,
  windowMs = 60_000
): Promise<Response | null> {
  const allowed = await checkRateLimit(`api:${userId}`, maxRequests, windowMs);
  return allowed ? null : tooManyRequests();
}

/**
 * Input sanitization — strips HTML tags and normalizes whitespace.
 */
export function sanitizeString(input: string): string {
  return input.trim().replace(/<[^>]*>/g, '').replace(/[<>'"]/g, '');
}

/**
 * Validerar case ID format
 */
export function isValidCaseId(id: string): boolean {
  return /^ANS-\d{4}-\d{5}$/.test(id);
}
