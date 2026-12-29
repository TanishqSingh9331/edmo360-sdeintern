import crypto from 'crypto';
import type {
  AssetContent,
  AuditAction,
  AuditEntry,
  Campaign,
  CampaignAsset,
  CampaignBrief,
  GeneratorProvider,
  LiveCampaignItem,
  User,
} from '@/types/domain';
import { INSTITUTION_DOMAIN, INSTITUTION_NAME } from './constants';
import { canLaunchCampaign, runAssetChecks } from './checks';
import {
  ComplianceError,
  GateError,
  NotFoundError,
  ValidationError,
} from './errors';
import { computeEstimatedRegistrations, formatCurrency, slugify } from './format';
import { getContentGenerator } from './generator';
import { getStore, type CampaignStore } from './store';

function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function makeAudit(
  user: User,
  action: AuditAction,
  campaign: Pick<Campaign, 'id' | 'brief'>,
  entityType: AuditEntry['entityType'],
  summary: string,
  entityId?: string,
  metadata?: Record<string, unknown>
): AuditEntry {
  return {
    id: newId('aud'),
    timestamp: new Date().toISOString(),
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    userRole: user.role,
    action,
    campaignId: campaign.id,
    campaignTitle: campaign.brief.title,
    entityType,
    entityId,
    summary,
    metadata,
  };
}

function assertMarketingRole(user: User): void {
  if (user.role !== 'MARKETING') {
    throw new GateError('Only Marketing users can modify campaigns.');
  }
}

export class CampaignService {
  private readonly store: CampaignStore;

  constructor(store?: CampaignStore) {
    this.store = store ?? getStore();
  }

  async listCampaigns(): Promise<Campaign[]> {
    return this.store.listCampaigns();
  }

  async getCampaignOrThrow(campaignId: string): Promise<Campaign> {
    const campaign = await this.store.getCampaign(campaignId);
    if (!campaign) {
      throw new NotFoundError(`Campaign "${campaignId}" was not found.`);
    }
    return campaign;
  }

  async listAuditLogs(campaignId?: string): Promise<AuditEntry[]> {
    return this.store.listAuditLogs(campaignId);
  }

  async createBriefAndRecommendations(
    user: User,
    brief: CampaignBrief,
    provider: GeneratorProvider = 'template'
  ): Promise<Campaign> {
    assertMarketingRole(user);
    const generator = getContentGenerator(provider);
    const recommendations = await generator.generateRecommendations(brief);
    const now = new Date().toISOString();

    const campaign: Campaign = {
      id: newId('cmp'),
      institution: INSTITUTION_NAME,
      status: 'RECOMMENDATIONS',
      brief,
      recommendations,
      assets: [],
      provider: generator.name,
      createdAt: now,
      createdBy: user.email,
      updatedAt: now,
    };

    await this.store.saveCampaign(campaign);
    await this.store.appendAudit(
      makeAudit(
        user,
        'BRIEF_CREATED',
        campaign,
        'campaign',
        `Created event brief for "${brief.title}" (${brief.program}, ${formatCurrency(brief.paidBudget)} paid budget, goal ${brief.registrationGoal}).`,
        campaign.id,
        { provider: generator.name, eventType: brief.eventType }
      )
    );
    await this.store.appendAudit(
      makeAudit(
        user,
        'RECOMMENDATIONS_GENERATED',
        campaign,
        'recommendation',
        `Generated ${recommendations.length} channel recommendations using ${generator.name} provider.`,
        campaign.id,
        { count: recommendations.length, provider: generator.name }
      )
    );

    return campaign;
  }

  async regenerateRecommendations(
    user: User,
    campaignId: string,
    provider?: GeneratorProvider
  ): Promise<Campaign> {
    assertMarketingRole(user);
    const campaign = await this.getCampaignOrThrow(campaignId);
    if (campaign.status === 'LAUNCHED') {
      throw new GateError('Cannot modify recommendations for a campaign that is already live.');
    }

    const chosenProvider = provider ?? campaign.provider;
    const generator = getContentGenerator(chosenProvider);
    const recommendations = await generator.generateRecommendations(campaign.brief);

    campaign.recommendations = recommendations;
    campaign.provider = generator.name;
    campaign.status = 'RECOMMENDATIONS';
    campaign.assets = [];
    campaign.planApprovedAt = undefined;
    campaign.planApprovedBy = undefined;
    campaign.updatedAt = new Date().toISOString();

    await this.store.saveCampaign(campaign);
    await this.store.appendAudit(
      makeAudit(
        user,
        'RECOMMENDATIONS_GENERATED',
        campaign,
        'recommendation',
        `Regenerated ${recommendations.length} channel recommendations using ${generator.name}.`,
        campaign.id
      )
    );
    return campaign;
  }

  async updateRecommendation(
    user: User,
    campaignId: string,
    recId: string,
    patch: { selected?: boolean; budget?: number }
  ): Promise<Campaign> {
    assertMarketingRole(user);
    const campaign = await this.getCampaignOrThrow(campaignId);
    if (campaign.status === 'LAUNCHED') {
      throw new GateError('Cannot edit recommendations after campaign launch.');
    }

    const rec = campaign.recommendations.find((r) => r.id === recId);
    if (!rec) {
      throw new NotFoundError(`Recommendation "${recId}" was not found.`);
    }

    const changes: string[] = [];
    if (patch.selected !== undefined && patch.selected !== rec.selected) {
      rec.selected = patch.selected;
      changes.push(patch.selected ? 'selected' : 'deselected');
    }
    if (patch.budget !== undefined) {
      const nextBudget = Math.max(0, Math.round(patch.budget));
      if (nextBudget !== rec.budget) {
        changes.push(`budget ${formatCurrency(rec.budget)} → ${formatCurrency(nextBudget)}`);
        rec.budget = nextBudget;
        rec.estimatedRegistrations = computeEstimatedRegistrations(
          nextBudget,
          rec.costPerRegistration
        );
      }
    }

    // If plan was previously approved and selection changed, return to RECOMMENDATIONS so
    // draft set stays consistent and requires re-approval.
    if (campaign.status === 'PLAN_APPROVED' && patch.selected !== undefined) {
      campaign.status = 'RECOMMENDATIONS';
      campaign.planApprovedAt = undefined;
      campaign.planApprovedBy = undefined;
    }

    campaign.updatedAt = new Date().toISOString();
    await this.store.saveCampaign(campaign);

    if (changes.length > 0) {
      await this.store.appendAudit(
        makeAudit(
          user,
          'RECOMMENDATION_UPDATED',
          campaign,
          'recommendation',
          `Updated ${rec.channelLabel}: ${changes.join(', ')} (est. ${rec.estimatedRegistrations} registrations).`,
          rec.id,
          { channel: rec.channel, budget: rec.budget, selected: rec.selected }
        )
      );
    }

    return campaign;
  }

  async approvePlanAndGenerateDrafts(
    user: User,
    campaignId: string,
    provider?: GeneratorProvider
  ): Promise<Campaign> {
    assertMarketingRole(user);
    const campaign = await this.getCampaignOrThrow(campaignId);
    if (campaign.status === 'LAUNCHED') {
      throw new GateError('Campaign is already launched.');
    }

    const selectedRecs = campaign.recommendations.filter((r) => r.selected);
    if (selectedRecs.length === 0) {
      throw new GateError(
        'Select at least one campaign channel recommendation before approving the plan.'
      );
    }

    const chosenProvider = provider ?? campaign.provider;
    const generator = getContentGenerator(chosenProvider);
    const now = new Date().toISOString();

    const assets: CampaignAsset[] = [];

    for (const rec of selectedRecs) {
      const content = await generator.generateChannelCopy(campaign.brief, rec, 0);
      const checkIssues = runAssetChecks({ content });
      assets.push({
        id: newId(`ast_${rec.channel.slice(0, 2)}`),
        type: 'ad_copy',
        channel: rec.channel,
        title: `${rec.channelLabel} Ad Copy`,
        status: 'DRAFT',
        provider: generator.name,
        variant: 0,
        content,
        checkIssues,
        updatedAt: now,
        updatedBy: user.email,
      });
    }

    const lpContent = await generator.generateLandingPage(campaign.brief, selectedRecs, 0);
    assets.push({
      id: newId('ast_lp'),
      type: 'landing_page',
      title: 'Event Landing Page',
      status: 'DRAFT',
      provider: generator.name,
      variant: 0,
      content: lpContent,
      checkIssues: runAssetChecks({ content: lpContent }),
      updatedAt: now,
      updatedBy: user.email,
    });

    const formContent = await generator.generateRegistrationForm(campaign.brief, 0);
    assets.push({
      id: newId('ast_fm'),
      type: 'registration_form',
      title: 'Event Registration Form',
      status: 'DRAFT',
      provider: generator.name,
      variant: 0,
      content: formContent,
      checkIssues: runAssetChecks({ content: formContent }),
      updatedAt: now,
      updatedBy: user.email,
    });

    const totalEst = selectedRecs.reduce((sum, r) => sum + r.estimatedRegistrations, 0);
    const totalBudget = selectedRecs.reduce((sum, r) => sum + r.budget, 0);

    campaign.status = 'PLAN_APPROVED';
    campaign.provider = generator.name;
    campaign.assets = assets;
    campaign.planApprovedAt = now;
    campaign.planApprovedBy = user.email;
    campaign.updatedAt = now;

    await this.store.saveCampaign(campaign);
    await this.store.appendAudit(
      makeAudit(
        user,
        'PLAN_APPROVED',
        campaign,
        'campaign',
        `Approved plan with ${selectedRecs.length} channel${
          selectedRecs.length === 1 ? '' : 's'
        } (${formatCurrency(totalBudget)} total, est. ${totalEst} vs goal ${
          campaign.brief.registrationGoal
        }).`,
        campaign.id,
        { selectedChannels: selectedRecs.map((r) => r.channel), totalBudget, totalEst }
      )
    );
    await this.store.appendAudit(
      makeAudit(
        user,
        'DRAFTS_GENERATED',
        campaign,
        'asset',
        `Generated ${assets.length} draft assets (${selectedRecs.length} ad copy, 1 landing page, 1 registration form).`,
        campaign.id,
        { provider: generator.name, assetCount: assets.length }
      )
    );

    return campaign;
  }

  async editAsset(
    user: User,
    campaignId: string,
    assetId: string,
    content: AssetContent
  ): Promise<Campaign> {
    assertMarketingRole(user);
    const campaign = await this.getCampaignOrThrow(campaignId);
    if (campaign.status === 'LAUNCHED') {
      throw new GateError('Cannot edit assets after the campaign has launched.');
    }
    if (campaign.status !== 'PLAN_APPROVED') {
      throw new GateError('Approve the campaign plan before editing draft assets.');
    }

    const asset = campaign.assets.find((a) => a.id === assetId);
    if (!asset) {
      throw new NotFoundError(`Asset "${assetId}" was not found.`);
    }

    if (asset.content.kind !== content.kind) {
      throw new ValidationError(
        `Asset content kind mismatch: expected "${asset.content.kind}", got "${content.kind}".`
      );
    }

    // Preserve channel identity for ad_copy assets
    if (asset.content.kind === 'ad_copy' && content.kind === 'ad_copy') {
      if (asset.content.channel !== content.channel) {
        throw new ValidationError('Cannot change the channel of an existing ad copy asset.');
      }
    }

    const wasApproved = asset.status === 'APPROVED';
    const checkIssues = runAssetChecks({ content });
    const now = new Date().toISOString();

    asset.content = content;
    asset.checkIssues = checkIssues;
    // Any edit invalidates prior approval so changes must pass checks and be re-approved!
    asset.status = 'DRAFT';
    asset.approvedAt = undefined;
    asset.approvedBy = undefined;
    asset.updatedAt = now;
    asset.updatedBy = user.email;
    campaign.updatedAt = now;

    await this.store.saveCampaign(campaign);
    await this.store.appendAudit(
      makeAudit(
        user,
        'ASSET_EDITED',
        campaign,
        'asset',
        `Edited ${asset.title}${wasApproved ? ' (approval reset to Draft)' : ''}${
          checkIssues.length > 0 ? ` — ${checkIssues.length} compliance issue(s) detected` : ' — all checks pass'
        }.`,
        asset.id,
        { checkIssueCount: checkIssues.length, wasApproved }
      )
    );

    return campaign;
  }

  async regenerateAsset(
    user: User,
    campaignId: string,
    assetId: string,
    provider?: GeneratorProvider
  ): Promise<Campaign> {
    assertMarketingRole(user);
    const campaign = await this.getCampaignOrThrow(campaignId);
    if (campaign.status === 'LAUNCHED') {
      throw new GateError('Cannot regenerate assets after launch.');
    }
    if (campaign.status !== 'PLAN_APPROVED') {
      throw new GateError('Approve the campaign plan before regenerating assets.');
    }

    const asset = campaign.assets.find((a) => a.id === assetId);
    if (!asset) {
      throw new NotFoundError(`Asset "${assetId}" was not found.`);
    }

    const chosenProvider = provider ?? campaign.provider;
    const generator = getContentGenerator(chosenProvider);
    const nextVariant = asset.variant + 1;

    let newContent: AssetContent;
    if (asset.type === 'ad_copy' && asset.channel) {
      const rec =
        campaign.recommendations.find((r) => r.channel === asset.channel) ??
        campaign.recommendations[0];
      newContent = await generator.generateChannelCopy(campaign.brief, rec, nextVariant);
    } else if (asset.type === 'landing_page') {
      newContent = await generator.generateLandingPage(
        campaign.brief,
        campaign.recommendations.filter((r) => r.selected),
        nextVariant
      );
    } else {
      newContent = await generator.generateRegistrationForm(campaign.brief, nextVariant);
    }

    const now = new Date().toISOString();
    asset.content = newContent;
    asset.variant = nextVariant;
    asset.provider = generator.name;
    asset.status = 'DRAFT';
    asset.approvedAt = undefined;
    asset.approvedBy = undefined;
    asset.checkIssues = runAssetChecks({ content: newContent });
    asset.updatedAt = now;
    asset.updatedBy = user.email;
    campaign.updatedAt = now;

    await this.store.saveCampaign(campaign);
    await this.store.appendAudit(
      makeAudit(
        user,
        'ASSET_REGENERATED',
        campaign,
        'asset',
        `Regenerated ${asset.title} (variant ${nextVariant + 1}) via ${generator.name}.`,
        asset.id,
        { provider: generator.name, variant: nextVariant }
      )
    );

    return campaign;
  }

  async approveAsset(user: User, campaignId: string, assetId: string): Promise<Campaign> {
    assertMarketingRole(user);
    const campaign = await this.getCampaignOrThrow(campaignId);
    if (campaign.status === 'LAUNCHED') {
      throw new GateError('Campaign is already launched.');
    }
    if (campaign.status !== 'PLAN_APPROVED') {
      throw new GateError('Approve the campaign plan before approving assets.');
    }

    const asset = campaign.assets.find((a) => a.id === assetId);
    if (!asset) {
      throw new NotFoundError(`Asset "${assetId}" was not found.`);
    }

    // Authoritative server-side step 4 compliance check!
    const issues = runAssetChecks(asset);
    asset.checkIssues = issues;

    if (issues.length > 0) {
      campaign.updatedAt = new Date().toISOString();
      await this.store.saveCampaign(campaign);
      await this.store.appendAudit(
        makeAudit(
          user,
          'ASSET_APPROVAL_BLOCKED',
          campaign,
          'asset',
          `Blocked approval of ${asset.title}: ${issues.length} compliance issue(s) (${issues[0].code}).`,
          asset.id,
          { issues }
        )
      );
      throw new ComplianceError(
        issues,
        `Cannot approve "${asset.title}" until ${issues.length} compliance issue${
          issues.length === 1 ? ' is' : 's are'
        } resolved.`
      );
    }

    const now = new Date().toISOString();
    asset.status = 'APPROVED';
    asset.approvedAt = now;
    asset.approvedBy = user.email;
    asset.updatedAt = now;
    asset.updatedBy = user.email;
    campaign.updatedAt = now;

    await this.store.saveCampaign(campaign);
    await this.store.appendAudit(
      makeAudit(
        user,
        'ASSET_APPROVED',
        campaign,
        'asset',
        `Approved ${asset.title} (all compliance checks passed).`,
        asset.id
      )
    );

    return campaign;
  }

  async launchCampaign(
    user: User,
    campaignId: string,
    confirmed: boolean
  ): Promise<Campaign> {
    assertMarketingRole(user);
    if (!confirmed) {
      throw new GateError('Explicit launch confirmation is required before going live.');
    }

    const campaign = await this.getCampaignOrThrow(campaignId);
    const readiness = canLaunchCampaign(campaign);
    if (!readiness.ready) {
      throw new GateError(
        `Launch blocked: ${readiness.reasons.join(' ')}`,
        { reasons: readiness.reasons }
      );
    }

    const now = new Date().toISOString();
    const selectedRecs = campaign.recommendations.filter((r) => r.selected);
    const lpAsset = campaign.assets.find((a) => a.type === 'landing_page');
    const lpSlug =
      lpAsset && lpAsset.content.kind === 'landing_page'
        ? lpAsset.content.slug
        : slugify(campaign.brief.title);

    const items: LiveCampaignItem[] = selectedRecs.map((rec) => {
      const code = rec.channel.slice(0, 2).toUpperCase();
      const liveId = `LIVE-${code}-${crypto.randomInt(1000, 9999)}`;
      const subdomain = rec.channel === 'email' ? 'crm' : 'ads';
      return {
        liveId,
        channel: rec.channel,
        label: rec.channelLabel,
        status: 'LIVE',
        url: `https://${subdomain}.${INSTITUTION_DOMAIN}/${rec.channel}/${liveId.toLowerCase()}`,
        budget: rec.budget,
        estimatedRegistrations: rec.estimatedRegistrations,
        launchedAt: now,
      };
    });

    items.push({
      liveId: `LIVE-LP-${crypto.randomInt(1000, 9999)}`,
      channel: 'landing_page',
      label: 'Event Landing Page',
      status: 'LIVE',
      url: `https://${INSTITUTION_DOMAIN}/events/${lpSlug}`,
      budget: 0,
      estimatedRegistrations: 0,
      launchedAt: now,
    });

    items.push({
      liveId: `LIVE-FM-${crypto.randomInt(1000, 9999)}`,
      channel: 'registration_form',
      label: 'Event Registration Form',
      status: 'LIVE',
      url: `https://${INSTITUTION_DOMAIN}/events/${lpSlug}/register`,
      budget: 0,
      estimatedRegistrations: 0,
      launchedAt: now,
    });

    const totalBudget = selectedRecs.reduce((sum, r) => sum + r.budget, 0);
    const totalEstimatedRegistrations = selectedRecs.reduce(
      (sum, r) => sum + r.estimatedRegistrations,
      0
    );

    campaign.status = 'LAUNCHED';
    campaign.launch = {
      launchedAt: now,
      launchedBy: user.email,
      totalBudget,
      totalEstimatedRegistrations,
      items,
    };
    campaign.updatedAt = now;

    await this.store.saveCampaign(campaign);
    await this.store.appendAudit(
      makeAudit(
        user,
        'CAMPAIGN_LAUNCHED',
        campaign,
        'launch',
        `Launched ${items.length} simulated live items (${selectedRecs.length} channels, landing page, registration form) totaling ${formatCurrency(totalBudget)}.`,
        campaign.id,
        {
          totalBudget,
          totalEstimatedRegistrations,
          itemIds: items.map((i) => i.liveId),
        }
      )
    );

    return campaign;
  }

  async deleteCampaign(user: User, campaignId: string): Promise<void> {
    assertMarketingRole(user);
    const campaign = await this.getCampaignOrThrow(campaignId);
    await this.store.deleteCampaign(campaignId);
    await this.store.appendAudit(
      makeAudit(
        user,
        'CAMPAIGN_DELETED',
        campaign,
        'campaign',
        `Deleted campaign "${campaign.brief.title}".`,
        campaign.id
      )
    );
  }
}

export function getCampaignService(): CampaignService {
  return new CampaignService(getStore());
}
