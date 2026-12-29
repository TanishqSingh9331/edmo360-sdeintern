import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireMarketingUser } from '@/lib/auth';
import { getCampaignService } from '@/lib/campaign-service';
import { handleApiError } from '@/lib/http';
import { providerSchema } from '@/lib/validation';

const bodySchema = z.object({ provider: providerSchema }).optional();

export async function POST(
  req: NextRequest,
  context: { params: { id: string; assetId: string } }
) {
  try {
    const user = requireMarketingUser(req);
    const raw = await req.json().catch(() => ({}));
    const parsed = bodySchema.parse(raw);
    const campaign = await getCampaignService().regenerateAsset(
      user,
      context.params.id,
      context.params.assetId,
      parsed?.provider
    );
    return NextResponse.json({ campaign });
  } catch (err) {
    return handleApiError(err);
  }
}
