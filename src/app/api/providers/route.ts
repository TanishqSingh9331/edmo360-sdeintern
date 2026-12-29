import { NextRequest, NextResponse } from 'next/server';
import { requireMarketingUser } from '@/lib/auth';
import { listProviderStatus } from '@/lib/generator';
import { handleApiError } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    requireMarketingUser(req);
    return NextResponse.json({ providers: listProviderStatus() });
  } catch (err) {
    return handleApiError(err);
  }
}
