import { NextRequest, NextResponse } from 'next/server';
import { requireMarketingUser } from '@/lib/auth';
import { getCampaignService } from '@/lib/campaign-service';
import { handleApiError } from '@/lib/http';
import { editAssetSchema } from '@/lib/validation';
import type { AssetContent } from '@/types/domain';

export async function PATCH(
  req: NextRequest,
  context: { params: { id: string; assetId: string } }
) {
  try {
    const user = requireMarketingUser(req);
    const body = await req.json();
    const parsed = editAssetSchema.parse(body);
    const campaign = await getCampaignService().editAsset(
      user,
      context.params.id,
      context.params.assetId,
      parsed.content as AssetContent
    );
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleApiError(err);
  }
}
