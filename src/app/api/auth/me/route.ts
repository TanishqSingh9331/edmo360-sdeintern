import { NextRequest, NextResponse } from 'next/server';
import { getSessionUserFromRequest } from '@/lib/auth';
import { DEMO_USERS } from '@/lib/constants';
import { getStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = getSessionUserFromRequest(req);
  return NextResponse.json({
    user,
    demoUsers: DEMO_USERS,
    storage: getStore().getInfo(),
  });
}
