import type { NextRequest } from 'next/server';
import { signingErrorResponse } from '@/lib/bankid/http';
import { publicSigningRateLimit } from '@/lib/bankid/public-guard';
import { getEmployeeSigningView } from '@/lib/bankid/signing';

interface RouteContext {
  params: Promise<{ token: string }>;
}

/**
 * GET /api/public/sign/[token]
 * Avtalet som arbetstagaren ska signera (publik, länken är behörigheten)
 */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { token } = await context.params;
    const limited = await publicSigningRateLimit(req.headers, token);
    if (limited) return limited;

    return Response.json(await getEmployeeSigningView(token), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return signingErrorResponse(error);
  }
}
