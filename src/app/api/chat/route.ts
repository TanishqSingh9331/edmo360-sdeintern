import { NextRequest, NextResponse } from 'next/server';
import { requireMarketingUser } from '@/lib/auth';
import { handleChatCommand } from '@/lib/chat-agent';
import { handleApiError } from '@/lib/http';
import { chatRequestSchema } from '@/lib/validation';

export async function POST(req: NextRequest) {
  try {
    const user = requireMarketingUser(req);
    const body = await req.json();
    const parsed = chatRequestSchema.parse(body);

    const response = await handleChatCommand(
      user,
      parsed.message,
      parsed.activeCampaignId,
      parsed.provider
    );
    return NextResponse.json(response);
  } catch (err) {
    return handleApiError(err);
  }
}
