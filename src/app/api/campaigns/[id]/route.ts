import { NextRequest, NextResponse } from 'next/server';
import { requireMarketingUser } from '@/lib/auth';
import { getCampaignService } from '@/lib/campaign-service';
import { handleApiError } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    requireMarketingUser(req);
    const campaign = await getCampaignService().getCampaignOrThrow(context.params.id);
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const user = requireMarketingUser(req);
    await getCampaignService().deleteCampaign(user, context.params.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
