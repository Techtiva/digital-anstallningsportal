import type { NextRequest } from 'next/server';
import { signingErrorResponse } from '@/lib/bankid/http';
import { publicSigningRateLimit } from '@/lib/bankid/public-guard';
import { endUserIp, startEmployeeSigning } from '@/lib/bankid/signing';

interface RouteContext {
  params: Promise<{ token: string }>;
}

/**
 * POST /api/public/sign/[token]/bankid
 * Startar arbetstagarens BankID-signering; bara arbetstagarens personnummer godtas av BankID
 */
export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const { token } = await context.params;
    const limited = await publicSigningRateLimit(req.headers, token);
    if (limited) return limited;

    return Response.json(await startEmployeeSigning(token, endUserIp(req.headers)));
  } catch (error) {
    return signingErrorResponse(error);
  }
}
