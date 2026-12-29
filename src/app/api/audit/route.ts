import { NextRequest, NextResponse } from 'next/server';
import { requireMarketingUser } from '@/lib/auth';
import { getCampaignService } from '@/lib/campaign-service';
import { handleApiError } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    requireMarketingUser(req);
    const campaignId = req.nextUrl.searchParams.get('campaignId') ?? undefined;
    const logs = await getCampaignService().listAuditLogs(campaignId);
    return NextResponse.json({ logs });
  } catch (err) {
    return handleApiError(err);
  }
}
