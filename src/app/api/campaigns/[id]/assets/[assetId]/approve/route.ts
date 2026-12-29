import { NextRequest, NextResponse } from 'next/server';
import { requireMarketingUser } from '@/lib/auth';
import { getCampaignService } from '@/lib/campaign-service';
import { handleApiError } from '@/lib/http';

export async function POST(
  req: NextRequest,
  context: { params: { id: string; assetId: string } }
) {
  try {
    const user = requireMarketingUser(req);
    const campaign = await getCampaignService().approveAsset(
      user,
      context.params.id,
      context.params.assetId
    );
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleApiError(err);
  }
}
