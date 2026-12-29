import { NextResponse } from 'next/server';
import { getStore } from '@/lib/store';
import { listProviderStatus } from '@/lib/generator';

export const dynamic = 'force-dynamic';

export async function GET() {
  const storeInfo = getStore().getInfo();
  return NextResponse.json({
    ok: true,
    service: 'edmo360-campaign-planner',
    institution: 'Connected University',
    storage: storeInfo,
    providers: listProviderStatus(),
    timestamp: new Date().toISOString(),
  });
}
