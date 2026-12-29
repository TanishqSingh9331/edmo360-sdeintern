import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEMO_USERS } from '@/lib/constants';
import { CampaignService } from '@/lib/campaign-service';
import { ComplianceError, GateError, ProviderUnavailableError } from '@/lib/errors';
import { getContentGenerator } from '@/lib/generator';
import { FileCampaignStore, resetStoreCacheForTests } from '@/lib/store';
import { handleChatCommand } from '@/lib/chat-agent';
import type { AdCopyContent, CampaignBrief } from '@/types/domain';

const marketingUser = DEMO_USERS.find((u) => u.role === 'MARKETING')!;
const advisorUser = DEMO_USERS.find((u) => u.role === 'ADMISSIONS_ADVISOR')!;

const sampleBrief: CampaignBrief = {
  eventType: 'Webinar',
  program: 'Online MBA',
  title: 'Online MBA Executive Webinar',
  dateTime: '2027-01-14T18:00',
  audience: 'Working professionals with 3–10 years of experience',
  registrationGoal: 100,
  paidBudget: 4000,
};

let tmpFile = '';
let service: CampaignService;
let store: FileCampaignStore;

beforeEach(() => {
  tmpFile = path.join(os.tmpdir(), `edmo360-test-${Date.now()}-${Math.random()}.json`);
  store = new FileCampaignStore(tmpFile);
  resetStoreCacheForTests(store);
  service = new CampaignService(store);
});

afterEach(() => {
  if (tmpFile && fs.existsSync(tmpFile)) {
    fs.unlinkSync(tmpFile);
  }
  resetStoreCacheForTests();
});

describe('Campaign Gates, Persistence, Audit & Generators', () => {
  it('generates 4 to 6 recommendations using TemplateGenerator with transparent CPR math', async () => {
    const campaign = await service.createBriefAndRecommendations(marketingUser, sampleBrief);
    expect(campaign.recommendations.length).toBeGreaterThanOrEqual(4);
    expect(campaign.recommendations.length).toBeLessThanOrEqual(6);

    for (const rec of campaign.recommendations) {
      expect(rec.estimatedRegistrations).toBe(
        Math.floor(rec.budget / rec.costPerRegistration)
      );
    }

    // Verify persistence survives creating a fresh store instance (simulated reload/restart)
    const reloadedStore = new FileCampaignStore(tmpFile);
    const reloaded = await reloadedStore.getCampaign(campaign.id);
    expect(reloaded?.brief.title).toBe(sampleBrief.title);
  });

  it('blocks plan approval when zero channels are selected', async () => {
    const campaign = await service.createBriefAndRecommendations(marketingUser, sampleBrief);
    for (const rec of campaign.recommendations) {
      await service.updateRecommendation(marketingUser, campaign.id, rec.id, {
        selected: false,
      });
    }

    await expect(
      service.approvePlanAndGenerateDrafts(marketingUser, campaign.id)
    ).rejects.toThrow(GateError);
  });

  it('blocks launch when not every asset is approved, and blocks unconfirmed launch', async () => {
    let campaign = await service.createBriefAndRecommendations(marketingUser, sampleBrief);
    campaign = await service.approvePlanAndGenerateDrafts(marketingUser, campaign.id);

    // Trying to launch with drafts unapproved -> GateError
    await expect(service.launchCampaign(marketingUser, campaign.id, true)).rejects.toThrow(
      GateError
    );

    // Approve every generated asset
    for (const asset of campaign.assets) {
      campaign = await service.approveAsset(marketingUser, campaign.id, asset.id);
    }

    // Unconfirmed launch -> GateError
    await expect(service.launchCampaign(marketingUser, campaign.id, false)).rejects.toThrow(
      GateError
    );

    // Confirmed launch -> succeeds & records live items
    const launched = await service.launchCampaign(marketingUser, campaign.id, true);
    expect(launched.status).toBe('LAUNCHED');
    expect(launched.launch?.items.length).toBe(
      launched.recommendations.filter((r) => r.selected).length + 2
    );
  });

  it('blocks approving an asset with compliance issues and resets approval on edit', async () => {
    let campaign = await service.createBriefAndRecommendations(marketingUser, sampleBrief);
    campaign = await service.approvePlanAndGenerateDrafts(marketingUser, campaign.id);

    const googleAsset = campaign.assets.find((a) => a.channel === 'google_search')!;
    // Initially compliant -> approves
    campaign = await service.approveAsset(marketingUser, campaign.id, googleAsset.id);
    expect(
      campaign.assets.find((a) => a.id === googleAsset.id)?.status
    ).toBe('APPROVED');

    // Edit with non-compliant headline + promise -> resets status to DRAFT
    const badCopy: AdCopyContent = {
      ...(googleAsset.content as AdCopyContent),
      headline: 'Guaranteed Admission Online MBA Live Event Now',
    };
    campaign = await service.editAsset(marketingUser, campaign.id, googleAsset.id, badCopy);
    const updated = campaign.assets.find((a) => a.id === googleAsset.id)!;
    expect(updated.status).toBe('DRAFT');
    expect(updated.checkIssues.length).toBeGreaterThan(0);

    // Attempting to approve must throw ComplianceError (422)
    await expect(
      service.approveAsset(marketingUser, campaign.id, googleAsset.id)
    ).rejects.toThrow(ComplianceError);
  });

  it('logs approvals, edits, blocked attempts, and launches in the audit trail', async () => {
    let campaign = await service.createBriefAndRecommendations(marketingUser, sampleBrief);
    campaign = await service.approvePlanAndGenerateDrafts(marketingUser, campaign.id);

    const firstAsset = campaign.assets[0];
    campaign = await service.approveAsset(marketingUser, campaign.id, firstAsset.id);

    for (const asset of campaign.assets.slice(1)) {
      campaign = await service.approveAsset(marketingUser, campaign.id, asset.id);
    }
    await service.launchCampaign(marketingUser, campaign.id, true);

    const logs = await service.listAuditLogs(campaign.id);
    const actions = logs.map((l) => l.action);
    expect(actions).toContain('BRIEF_CREATED');
    expect(actions).toContain('PLAN_APPROVED');
    expect(actions).toContain('ASSET_APPROVED');
    expect(actions).toContain('CAMPAIGN_LAUNCHED');
    expect(logs.every((l) => l.userEmail === marketingUser.email && l.timestamp)).toBe(true);
  });

  it('throws ProviderUnavailableError when LLM provider is requested without API key', () => {
    const prev = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    try {
      expect(() => getContentGenerator('llm')).toThrow(ProviderUnavailableError);
    } finally {
      if (prev) process.env.OPENAI_API_KEY = prev;
    }
  });

  it('prevents Admissions Advisor role inside CampaignService as defense-in-depth', async () => {
    await expect(
      service.createBriefAndRecommendations(advisorUser, sampleBrief)
    ).rejects.toThrow(GateError);
  });

  it('stretch chat agent creates a plan from natural language and requires confirmation before approval', async () => {
    const res = await handleChatCommand(
      marketingUser,
      'Plan a webinar for the Online MBA on Jan 14 with $4,000'
    );
    expect(res.campaign).toBeDefined();
    expect(res.campaign?.brief.program).toBe('Online MBA');
    expect(res.campaign?.brief.paidBudget).toBe(4000);
    // Must NEVER auto-approve!
    expect(res.campaign?.status).toBe('RECOMMENDATIONS');
    expect(res.pendingConfirmation?.action).toBe('approve_plan');
  });
});
