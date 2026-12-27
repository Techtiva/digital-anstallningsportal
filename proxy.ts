import type { NextRequest} from 'next/server';
import { NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { hasAccess, isApiRoute, isPublicRoute } from './lib/rbac';
import type { UserRole } from './types/next-auth';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Ignorera API-routes (NextAuth hanterar sina egna routes)
  if (isApiRoute(pathname)) {
    return NextResponse.next();
  }

  // Ignorera statiska filer och Next.js internals
  if (pathname.startsWith('/_next') || pathname.startsWith('/static') || pathname.includes('.')) {
    return NextResponse.next();
  }

  // Tillåt publika routes
  if (isPublicRoute(pathname)) {
    return NextResponse.next();
  }

  // Hämta JWT token
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  // Development logging
  if (process.env.NODE_ENV === 'development') {
    console.warn(
      '[PROXY] pathname:',
      pathname,
      'token:',
      token ? { sub: token.sub, role: token.role } : null
    );
  }

  // Om användaren inte är inloggad, omdirigera till login
  if (!token) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('[PROXY] No token, redirecting to signin');
    }
    const signInUrl = new URL('/auth/signin', request.url);
    signInUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(signInUrl);
  }

  // Kontrollera om användaren har behörighet till denna route
  const userRole = token.role as UserRole | undefined;

  if (process.env.NODE_ENV === 'development') {
    console.warn('[PROXY] Checking access for role:', userRole, 'to path:', pathname);
  }

  if (!hasAccess(userRole, pathname)) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('[PROXY] Access denied, redirecting to unauthorized');
    }
    return NextResponse.redirect(new URL('/unauthorized', request.url));
  }

  if (process.env.NODE_ENV === 'development') {
    console.warn('[PROXY] Access granted');
  }

  // Användaren har behörighet, fortsätt
  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};
