import { NextRequest, NextResponse } from 'next/server';
import { requireMarketingUser } from '@/lib/auth';
import { getCampaignService } from '@/lib/campaign-service';
import { handleApiError } from '@/lib/http';
import { createCampaignSchema } from '@/lib/validation';
import type { EventType } from '@/types/domain';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    requireMarketingUser(req);
    const campaigns = await getCampaignService().listCampaigns();
    return NextResponse.json({ campaigns });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = requireMarketingUser(req);
    const body = await req.json();
    const parsed = createCampaignSchema.parse(body);

    const campaign = await getCampaignService().createBriefAndRecommendations(
      user,
      {
        ...parsed.brief,
        eventType: parsed.brief.eventType as EventType,
      },
      parsed.provider ?? 'template'
    );
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
