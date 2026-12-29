import { NextRequest, NextResponse } from 'next/server';
import { requireMarketingUser } from '@/lib/auth';
import { getCampaignService } from '@/lib/campaign-service';
import { handleApiError } from '@/lib/http';
import { launchCampaignSchema } from '@/lib/validation';

export async function POST(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const user = requireMarketingUser(req);
    const body = await req.json();
    const parsed = launchCampaignSchema.parse(body);
    const campaign = await getCampaignService().launchCampaign(
      user,
      context.params.id,
      parsed.confirmed
    );
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleApiError(err);
  }
}
