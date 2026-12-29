import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getCampaigns, POST as postCampaign } from '@/app/api/campaigns/route';
import { GET as getAudit } from '@/app/api/audit/route';
import { POST as postChat } from '@/app/api/chat/route';
import { POST as postApproveAsset } from '@/app/api/campaigns/[id]/assets/[assetId]/approve/route';
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/auth';
import { DEMO_USERS } from '@/lib/constants';
import { FileCampaignStore, resetStoreCacheForTests } from '@/lib/store';

const marketingUser = DEMO_USERS.find((u) => u.role === 'MARKETING')!;
const advisorUser = DEMO_USERS.find((u) => u.role === 'ADMISSIONS_ADVISOR')!;

let tmpFile = '';

function makeRequest(
  url: string,
  options: { method?: string; body?: unknown; token?: string } = {}
): NextRequest {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (options.token) {
    headers.set('cookie', `${SESSION_COOKIE_NAME}=${options.token}`);
  }
  return new NextRequest(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

beforeEach(() => {
  tmpFile = path.join(os.tmpdir(), `edmo360-api-${Date.now()}-${Math.random()}.json`);
  resetStoreCacheForTests(new FileCampaignStore(tmpFile));
});

afterEach(() => {
  if (tmpFile && fs.existsSync(tmpFile)) {
    fs.unlinkSync(tmpFile);
  }
  resetStoreCacheForTests();
});

describe('Server-Side API RBAC & Compliance Enforcement', () => {
  it('returns 401 for unauthenticated requests to planner API routes', async () => {
    const res1 = await getCampaigns(makeRequest('http://localhost/api/campaigns'));
    expect(res1.status).toBe(401);

    const res2 = await getAudit(makeRequest('http://localhost/api/audit'));
    expect(res2.status).toBe(401);
  });

  it('returns 403 Forbidden for Admissions Advisor on campaigns, audit, and chat APIs', async () => {
    const advisorToken = signSessionToken(advisorUser);

    const resList = await getCampaigns(
      makeRequest('http://localhost/api/campaigns', { token: advisorToken })
    );
    expect(resList.status).toBe(403);

    const resCreate = await postCampaign(
      makeRequest('http://localhost/api/campaigns', {
        method: 'POST',
        token: advisorToken,
        body: {
          brief: {
            eventType: 'Webinar',
            program: 'Online MBA',
            title: 'Unauthorized Attempt',
            dateTime: '2027-01-14T18:00',
            audience: 'Working adults',
            registrationGoal: 50,
            paidBudget: 1000,
          },
        },
      })
    );
    expect(resCreate.status).toBe(403);

    const resAudit = await getAudit(
      makeRequest('http://localhost/api/audit', { token: advisorToken })
    );
    expect(resAudit.status).toBe(403);

    const resChat = await postChat(
      makeRequest('http://localhost/api/chat', {
        method: 'POST',
        token: advisorToken,
        body: { message: 'Plan a webinar for the Online MBA on Jan 14 with $4,000' },
      })
    );
    expect(resChat.status).toBe(403);
  });

  it('returns 200 for Marketing user and returns 422 when approving seeded non-compliant Google ad', async () => {
    const marketingToken = signSessionToken(marketingUser);

    const resList = await getCampaigns(
      makeRequest('http://localhost/api/campaigns', { token: marketingToken })
    );
    expect(resList.status).toBe(200);
    const body = (await resList.json()) as { campaigns: Array<{ id: string }> };
    expect(body.campaigns.length).toBeGreaterThanOrEqual(1);

    // Try approving the seeded flagged Google Search asset directly via API
    const resApprove = await postApproveAsset(
      makeRequest('http://localhost/api/campaigns/cmp_mba_jan14/assets/ast_google_mba/approve', {
        method: 'POST',
        token: marketingToken,
      }),
      { params: { id: 'cmp_mba_jan14', assetId: 'ast_google_mba' } }
    );
    expect(resApprove.status).toBe(422);
    const errBody = (await resApprove.json()) as { code: string; issues: unknown[] };
    expect(errBody.code).toBe('COMPLIANCE_CHECK_FAILED');
    expect(errBody.issues.length).toBeGreaterThan(0);
  });
});
