import crypto from 'crypto';
import type {
  CampaignBrief,
  ChannelId,
  ChatMessageResponse,
  EventType,
  GeneratorProvider,
  User,
} from '@/types/domain';
import { EVENT_TYPES, PROGRAMS } from './constants';
import { canLaunchCampaign, runAssetChecks } from './checks';
import { formatCurrency } from './format';
import { getCampaignService } from './campaign-service';

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function parseBudget(text: string): number | null {
  const dollarMatch = text.match(/\$\s*([\d,]+(?:\.\d+)?)\s*(k)?/i);
  if (dollarMatch) {
    const base = parseFloat(dollarMatch[1].replace(/,/g, ''));
    return Math.round(dollarMatch[2] ? base * 1000 : base);
  }
  const wordMatch = text.match(/([\d,]+)\s*(k)?\s*(?:dollars|usd|budget)/i);
  if (wordMatch) {
    const base = parseFloat(wordMatch[1].replace(/,/g, ''));
    return Math.round(wordMatch[2] ? base * 1000 : base);
  }
  return null;
}

function parseGoal(text: string): number | null {
  const m = text.match(/(?:goal|target|aim for|for)\s*(?:of\s*)?(\d{2,5})\s*(?:registrations?|regs|rsvps|attendees|signups?)/i);
  if (m) return parseInt(m[1], 10);
  return null;
}

function parseEventType(text: string): EventType {
  const lower = text.toLowerCase();
  for (const evt of EVENT_TYPES) {
    if (lower.includes(evt.toLowerCase())) return evt;
  }
  if (lower.includes('open house')) return 'Virtual Open House';
  if (lower.includes('info')) return 'Info Session';
  if (lower.includes('tour') || lower.includes('visit')) return 'Campus Visit';
  return 'Webinar';
}

function parseProgram(text: string): string {
  const lower = text.toLowerCase();
  for (const prog of PROGRAMS) {
    if (lower.includes(prog.toLowerCase())) return prog;
  }
  if (lower.includes('mba')) return 'Online MBA';
  if (lower.includes('data science') || lower.includes('msds')) return 'MS Data Science';
  if (lower.includes('cyber')) return 'MS Cybersecurity';
  if (lower.includes('computer science') || lower.includes('bs cs')) return 'BS Computer Science';
  if (lower.includes('public health') || lower.includes('mph')) return 'Master of Public Health';
  if (lower.includes('ai') || lower.includes('artificial intelligence')) return 'MS Artificial Intelligence';
  return 'Online MBA';
}

function parseDateTime(text: string): string {
  const match = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?\b/i
  );
  const now = new Date();
  let date = new Date(now.getTime() + 14 * 86400_000);
  if (match) {
    const month = MONTH_MAP[match[1].toLowerCase()];
    const day = parseInt(match[2], 10);
    let year = match[3] ? parseInt(match[3], 10) : now.getFullYear();
    const candidate = new Date(year, month, day, 18, 0);
    if (!match[3] && candidate < now) {
      year += 1;
    }
    date = new Date(year, month, day, 18, 0);
  }
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T18:00`;
}

function defaultAudienceForProgram(program: string): string {
  if (/mba/i.test(program)) {
    return 'Working professionals and emerging leaders seeking flexible graduate business education';
  }
  if (/data|ai|cyber|computer/i.test(program)) {
    return 'STEM graduates, analysts, and career switchers exploring applied tech programs';
  }
  return 'Prospective students researching accredited programs at Connected University';
}

function extractChannels(text: string): ChannelId[] {
  const lower = text.toLowerCase();
  const found: ChannelId[] = [];
  if (lower.includes('google')) found.push('google_search');
  if (lower.includes('meta') || lower.includes('facebook') || lower.includes('instagram')) found.push('meta');
  if (lower.includes('linkedin')) found.push('linkedin');
  if (lower.includes('retarget')) found.push('retargeting');
  if (lower.includes('email')) found.push('email');
  if (lower.includes('organic')) found.push('organic_social');
  return found;
}

/**
 * Stretch NL Campaign Planner Agent.
 * Executes safe planning/editing commands directly through CampaignService,
 * and ALWAYS returns an explicit pendingConfirmation before any approval or launch.
 */
export async function handleChatCommand(
  user: User,
  message: string,
  activeCampaignId?: string,
  provider: GeneratorProvider = 'template'
): Promise<ChatMessageResponse> {
  const service = getCampaignService();
  const lower = message.trim().toLowerCase();

  // 1. Intent: Launch campaign -> NEVER auto-launch, always ask for confirm button!
  if (/\blaunch\b/.test(lower)) {
    if (!activeCampaignId) {
      return {
        reply: 'Please select or create a campaign first before requesting a launch.',
        executedActions: [],
        providerUsed: 'rule-based',
      };
    }
    const campaign = await service.getCampaignOrThrow(activeCampaignId);
    const readiness = canLaunchCampaign(campaign);
    if (!readiness.ready) {
      return {
        reply: `I cannot launch "${campaign.brief.title}" yet. Here is what is blocking launch:\n${readiness.reasons
          .map((r) => `• ${r}`)
          .join('\n')}`,
        campaignId: campaign.id,
        campaign,
        executedActions: ['Checked launch readiness'],
        providerUsed: 'rule-based',
      };
    }

    const selected = campaign.recommendations.filter((r) => r.selected);
    const totalBudget = selected.reduce((s, r) => s + r.budget, 0);
    return {
      reply: `All ${campaign.assets.length} assets for "${campaign.brief.title}" are approved and pass compliance checks. Please confirm below to launch ${selected.length} channel(s), the landing page, and the registration form (${formatCurrency(totalBudget)} total).`,
      campaignId: campaign.id,
      campaign,
      executedActions: ['Verified all assets approved & compliant'],
      providerUsed: 'rule-based',
      pendingConfirmation: {
        id: `cfm_${crypto.randomBytes(4).toString('hex')}`,
        action: 'launch_campaign',
        campaignId: campaign.id,
        title: `Confirm Launch: ${campaign.brief.title}`,
        description: `Launch ${selected.length} channels + landing page + registration form (simulated).`,
        confirmLabel: 'Confirm & Launch Campaigns',
        items: selected.map((r) => ({
          id: r.id,
          label: `${r.channelLabel} (${formatCurrency(r.budget)}, est. ${r.estimatedRegistrations} regs)`,
        })),
      },
    };
  }

  // 2. Intent: Approve plan -> NEVER auto-approve, always return confirm card
  if (/\bapprove\b.*\bplan\b/.test(lower)) {
    if (!activeCampaignId) {
      return {
        reply: 'Select a campaign with recommendations first, then ask me to approve its plan.',
        executedActions: [],
        providerUsed: 'rule-based',
      };
    }
    const campaign = await service.getCampaignOrThrow(activeCampaignId);
    const selected = campaign.recommendations.filter((r) => r.selected);
    if (selected.length === 0) {
      return {
        reply: 'No channels are currently selected. Tell me which channels to select (for example, "select Meta, Google, and Email").',
        campaignId: campaign.id,
        campaign,
        executedActions: [],
        providerUsed: 'rule-based',
      };
    }
    const estTotal = selected.reduce((s, r) => s + r.estimatedRegistrations, 0);
    const budgetTotal = selected.reduce((s, r) => s + r.budget, 0);
    return {
      reply: `I am ready to approve the plan for "${campaign.brief.title}" with ${selected.length} selected channel(s) (${formatCurrency(budgetTotal)}, est. ${estTotal} vs goal ${campaign.brief.registrationGoal}) and generate all draft assets. Click Confirm below to proceed.`,
      campaignId: campaign.id,
      campaign,
      executedActions: [],
      providerUsed: 'rule-based',
      pendingConfirmation: {
        id: `cfm_${crypto.randomBytes(4).toString('hex')}`,
        action: 'approve_plan',
        campaignId: campaign.id,
        title: `Confirm Plan Approval`,
        description: `Approves ${selected.length} selected channels and generates ad copy, landing page, and registration form.`,
        confirmLabel: 'Confirm: Approve Plan & Generate Drafts',
        items: selected.map((r) => ({
          id: r.id,
          label: `${r.channelLabel} · ${formatCurrency(r.budget)} · est. ${r.estimatedRegistrations} regs`,
        })),
      },
    };
  }

  // 3. Intent: Approve assets -> NEVER auto-approve, surface blocked issues & confirm card
  if (/\bapprove\b/.test(lower)) {
    if (!activeCampaignId) {
      return {
        reply: 'Please select a campaign first so I can check its draft assets.',
        executedActions: [],
        providerUsed: 'rule-based',
      };
    }
    const campaign = await service.getCampaignOrThrow(activeCampaignId);
    if (campaign.status !== 'PLAN_APPROVED') {
      return {
        reply: 'Draft assets are only available after the plan is approved. Say "approve plan" first.',
        campaignId: campaign.id,
        campaign,
        executedActions: [],
        providerUsed: 'rule-based',
      };
    }

    const drafts = campaign.assets.filter((a) => a.status !== 'APPROVED');
    if (drafts.length === 0) {
      return {
        reply: `Every asset in "${campaign.brief.title}" is already approved! You can say "launch campaign" when ready.`,
        campaignId: campaign.id,
        campaign,
        executedActions: [],
        providerUsed: 'rule-based',
      };
    }

    const items = drafts.map((asset) => {
      const issues = runAssetChecks(asset);
      return {
        id: asset.id,
        label: asset.title,
        blocked: issues.length > 0,
        reason: issues.length > 0 ? issues[0].message : undefined,
      };
    });
    const eligibleCount = items.filter((i) => !i.blocked).length;

    return {
      reply:
        eligibleCount > 0
          ? `Found ${eligibleCount} draft asset(s) ready for approval${
              items.length - eligibleCount > 0
                ? ` and ${items.length - eligibleCount} blocked by compliance checks`
                : ''
            }. Review below and click Confirm to approve the compliant assets.`
          : `All ${drafts.length} remaining draft asset(s) are currently blocked by compliance checks. Fix the flagged copy or form issues in the Drafts tab first.`,
      campaignId: campaign.id,
      campaign,
      executedActions: ['Ran compliance checks across draft assets'],
      providerUsed: 'rule-based',
      pendingConfirmation:
        eligibleCount > 0
          ? {
              id: `cfm_${crypto.randomBytes(4).toString('hex')}`,
              action: 'approve_all_assets',
              campaignId: campaign.id,
              title: `Confirm Asset Approval (${eligibleCount} eligible)`,
              description:
                'Only assets passing all step 4 compliance checks will be approved. Blocked assets remain in Draft.',
              confirmLabel: `Confirm: Approve ${eligibleCount} Compliant Asset${eligibleCount === 1 ? '' : 's'}`,
              items,
            }
          : undefined,
    };
  }

  // 4. Intent: Update channel budget (e.g., "set Meta budget to $1,500")
  if (activeCampaignId && /\b(set|change|update)\b.*\bbudget\b/.test(lower)) {
    const channels = extractChannels(lower);
    const amount = parseBudget(message) ?? (() => {
      const m = lower.match(/\bto\s+(\d{2,6})\b/);
      return m ? parseInt(m[1], 10) : null;
    })();
    if (channels.length > 0 && amount !== null) {
      let campaign = await service.getCampaignOrThrow(activeCampaignId);
      const executed: string[] = [];
      for (const ch of channels) {
        const rec = campaign.recommendations.find((r) => r.channel === ch);
        if (rec) {
          campaign = await service.updateRecommendation(user, campaign.id, rec.id, {
            budget: amount,
            selected: true,
          });
          executed.push(`Set ${rec.channelLabel} budget to ${formatCurrency(amount)}`);
        }
      }
      if (executed.length > 0) {
        return {
          reply: `Done! ${executed.join('; ')}.`,
          campaignId: campaign.id,
          campaign,
          executedActions: executed,
          providerUsed: 'rule-based',
        };
      }
    }
  }

  // 5. Intent: Select specific channels
  if (activeCampaignId && /\b(select|enable|pick|include)\b/.test(lower)) {
    const channels = extractChannels(lower);
    if (channels.length > 0) {
      let campaign = await service.getCampaignOrThrow(activeCampaignId);
      const executed: string[] = [];
      for (const ch of channels) {
        const rec = campaign.recommendations.find((r) => r.channel === ch);
        if (rec) {
          campaign = await service.updateRecommendation(user, campaign.id, rec.id, {
            selected: true,
          });
          executed.push(`Selected ${rec.channelLabel}`);
        }
      }
      return {
        reply: `Updated channel selection: ${executed.join(', ')}. Say "approve plan" when you want me to ask for confirmation to generate drafts.`,
        campaignId: campaign.id,
        campaign,
        executedActions: executed,
        providerUsed: 'rule-based',
      };
    }
  }

  // 6. Intent: Status / checks summary
  if (activeCampaignId && /\b(status|check|summary|audit|ready|issues?)\b/.test(lower)) {
    const campaign = await service.getCampaignOrThrow(activeCampaignId);
    const selected = campaign.recommendations.filter((r) => r.selected);
    const est = selected.reduce((s, r) => s + r.estimatedRegistrations, 0);
    const blocked = campaign.assets.filter((a) => runAssetChecks(a).length > 0);
    const approved = campaign.assets.filter((a) => a.status === 'APPROVED');

    return {
      reply: `Status for "${campaign.brief.title}" (${campaign.status}):\n• Selected channels: ${selected.length} (est. ${est} / ${campaign.brief.registrationGoal} goal)\n• Draft assets: ${approved.length}/${campaign.assets.length} approved\n• Compliance issues: ${
        blocked.length > 0
          ? `${blocked.length} flagged (${blocked.map((b) => b.title).join(', ')})`
          : 'None detected'
      }`,
      campaignId: campaign.id,
      campaign,
      executedActions: ['Inspected campaign status & compliance checks'],
      providerUsed: 'rule-based',
    };
  }

  // 7. Intent: Plan a new campaign from natural language!
  // Example: "Plan a webinar for the Online MBA on Jan 14 with $4,000"
  if (/\b(plan|create|new|build|start|schedule)\b/.test(lower)) {
    const eventType = parseEventType(message);
    const program = parseProgram(message);
    const paidBudget = parseBudget(message) ?? 3000;
    const dateTime = parseDateTime(message);
    const registrationGoal = parseGoal(message) ?? Math.max(40, Math.round(paidBudget / 35));

    const brief: CampaignBrief = {
      eventType,
      program,
      title: `${program} ${eventType}`,
      dateTime,
      audience: defaultAudienceForProgram(program),
      registrationGoal,
      paidBudget,
    };

    let usedLlm = false;
    if (provider === 'llm' && process.env.OPENAI_API_KEY?.trim()) {
      try {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.OPENAI_API_KEY.trim()}`,
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
            temperature: 0.3,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content:
                  'Extract a Connected University event brief as JSON with keys: eventType (Webinar|Info Session|Virtual Open House|Campus Visit|Workshop), program, title, dateTime (YYYY-MM-DDTHH:MM), audience, registrationGoal (number), paidBudget (number).',
              },
              { role: 'user', content: message },
            ],
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
          const raw = data.choices?.[0]?.message?.content;
          if (raw) {
            const parsed = JSON.parse(raw) as Partial<CampaignBrief>;
            if (parsed.title) brief.title = String(parsed.title);
            if (parsed.program) brief.program = String(parsed.program);
            if (parsed.audience) brief.audience = String(parsed.audience);
            if (parsed.dateTime) brief.dateTime = String(parsed.dateTime);
            if (typeof parsed.registrationGoal === 'number' && parsed.registrationGoal >= 5) {
              brief.registrationGoal = Math.round(parsed.registrationGoal);
            }
            if (typeof parsed.paidBudget === 'number' && parsed.paidBudget >= 0) {
              brief.paidBudget = Math.round(parsed.paidBudget);
            }
            usedLlm = true;
          }
        }
      } catch {
        // Fall back cleanly to deterministic rule-based brief extraction
      }
    }

    const campaign = await service.createBriefAndRecommendations(user, brief, provider);
    const selected = campaign.recommendations.filter((r) => r.selected);
    const estTotal = selected.reduce((s, r) => s + r.estimatedRegistrations, 0);

    return {
      reply: `Created "${brief.title}" for ${dateTime.slice(0, 10)} with a ${formatCurrency(
        paidBudget
      )} paid budget and goal of ${registrationGoal} registrations.\nI generated ${
        campaign.recommendations.length
      } channel recommendations (${selected.length} pre-selected, est. ${estTotal} registrations).\nWant to approve this plan and generate drafts? Click Confirm below.`,
      campaignId: campaign.id,
      campaign,
      executedActions: [
        `Created brief: ${brief.title}`,
        `Generated ${campaign.recommendations.length} recommendations`,
      ],
      providerUsed: usedLlm ? 'llm' : 'rule-based',
      pendingConfirmation: {
        id: `cfm_${crypto.randomBytes(4).toString('hex')}`,
        action: 'approve_plan',
        campaignId: campaign.id,
        title: `Confirm Plan Approval: ${brief.title}`,
        description: `Approve ${selected.length} pre-selected channels and generate ad copy, landing page, and registration form.`,
        confirmLabel: 'Confirm: Approve Plan & Generate Drafts',
        items: selected.map((r) => ({
          id: r.id,
          label: `${r.channelLabel} · ${formatCurrency(r.budget)} · est. ${r.estimatedRegistrations} regs`,
        })),
      },
    };
  }

  return {
    reply: `Try asking me something like:\n• "Plan a webinar for the Online MBA on Jan 14 with $4,000"\n• "Select Google, Meta, and Email"\n• "Set Meta budget to $1,500"\n• "Approve plan"\n• "Approve all assets"\n• "Check status"\n• "Launch campaign"\n\nI will always ask you to click a Confirm button before approving or launching.`,
    executedActions: [],
    providerUsed: 'rule-based',
  };
}
