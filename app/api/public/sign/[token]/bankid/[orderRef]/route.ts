import type { NextRequest } from 'next/server';
import { signingErrorResponse } from '@/lib/bankid/http';
import { publicSigningRateLimit } from '@/lib/bankid/public-guard';
import { cancelEmployeeSigning, pollEmployeeSigning } from '@/lib/bankid/signing';

interface RouteContext {
  params: Promise<{ token: string; orderRef: string }>;
}

/**
 * GET /api/public/sign/[token]/bankid/[orderRef]
 * Status för arbetstagarens pågående signering; pollas varje sekund
 */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { token, orderRef } = await context.params;
    const limited = await publicSigningRateLimit(req.headers, token);
    if (limited) return limited;

    return Response.json(await pollEmployeeSigning(token, orderRef), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return signingErrorResponse(error);
  }
}

/**
 * DELETE /api/public/sign/[token]/bankid/[orderRef]
 * Avbryter signeringen
 */
export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const { token, orderRef } = await context.params;
    const limited = await publicSigningRateLimit(req.headers, token);
    if (limited) return limited;

    await cancelEmployeeSigning(token, orderRef);
    return new Response(null, { status: 204 });
  } catch (error) {
    return signingErrorResponse(error);
  }
}

