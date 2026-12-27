import type { NextRequest } from 'next/server';
import NextAuth from 'next-auth';
import { getAuthOptions } from '@/lib/auth';

// Inställningarna (inloggningsmetoder) läses per anrop, så ändringar i Systeminställningar gäller direkt
async function handler(req: NextRequest, context: { params: Promise<{ nextauth: string[] }> }) {
  return NextAuth(req, context, await getAuthOptions()) as Promise<Response>;
}

export { handler as GET, handler as POST };
