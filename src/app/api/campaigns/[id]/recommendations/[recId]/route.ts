import { NextRequest, NextResponse } from 'next/server';
import { requireMarketingUser } from '@/lib/auth';
import { getCampaignService } from '@/lib/campaign-service';
import { handleApiError } from '@/lib/http';
import { updateRecommendationSchema } from '@/lib/validation';

export async function PATCH(
  req: NextRequest,
  context: { params: { id: string; recId: string } }
) {
  try {
    const user = requireMarketingUser(req);
    const body = await req.json();
    const parsed = updateRecommendationSchema.parse(body);
    const campaign = await getCampaignService().updateRecommendation(
      user,
      context.params.id,
      context.params.recId,
      parsed
    );
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleApiError(err);
  }
}
