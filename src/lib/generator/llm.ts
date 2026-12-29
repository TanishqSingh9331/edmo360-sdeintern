import type {
  AdCopyContent,
  CampaignBrief,
  CampaignRecommendation,
  LandingPageContent,
  RegistrationFormContent,
} from '@/types/domain';
import { ProviderUnavailableError } from '@/lib/errors';
import { INSTITUTION_DOMAIN, INSTITUTION_NAME, CHANNEL_SPECS } from '@/lib/constants';
import { computeEstimatedRegistrations, slugify } from '@/lib/format';
import type { ContentGenerator } from './types';
import { TemplateGenerator } from './template';

/**
 * Optional LLM-backed generator.
 * Reads OPENAI_API_KEY (and optional OPENAI_MODEL) strictly from environment variables.
 * Never commits keys and fails explicitly with ProviderUnavailableError when unconfigured.
 */
export class LLMGenerator implements ContentGenerator {
  public readonly name = 'llm' as const;
  public readonly label = 'LLM Provider (OpenAI)';
  private readonly apiKey: string | undefined;
  private readonly model: string;
  private readonly templateHelper = new TemplateGenerator();

  constructor() {
    this.apiKey = process.env.OPENAI_API_KEY?.trim() || undefined;
    this.model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
  }

  public get isAvailable(): boolean {
    return Boolean(this.apiKey);
  }

  private assertConfigured(): string {
    if (!this.apiKey) {
      throw new ProviderUnavailableError(
        'LLM provider is not configured. Set OPENAI_API_KEY in your environment variables, or switch to the offline Template Generator.'
      );
    }
    return this.apiKey;
  }

  private async callJson<T>(systemPrompt: string, userPrompt: string): Promise<T> {
    const apiKey = this.assertConfigured();

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.7,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new ProviderUnavailableError(
        `LLM provider request failed (${res.status}): ${text.slice(0, 200)}`
      );
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content;
    if (!raw) {
      throw new ProviderUnavailableError('LLM provider returned an empty response.');
    }

    return JSON.parse(raw) as T;
  }

  async generateRecommendations(brief: CampaignBrief): Promise<CampaignRecommendation[]> {
    this.assertConfigured();
    const baseline = await this.templateHelper.generateRecommendations(brief);

    const parsed = await this.callJson<{
      recommendations: Array<{
        channel: string;
        audience: string;
        reason: string;
        budget: number;
        selected: boolean;
      }>;
    }>(
      `You are EDMO 360's campaign planning AI for ${INSTITUTION_NAME} (${INSTITUTION_DOMAIN}). Return valid JSON with key "recommendations" containing 4 to 6 items using channels from: google_search, meta, linkedin, retargeting, email, organic_social. Do not make admission or job guarantees.`,
      `Brief: ${JSON.stringify(brief)}`
    );

    if (!Array.isArray(parsed.recommendations) || parsed.recommendations.length < 4) {
      return baseline;
    }

    return parsed.recommendations.slice(0, 6).map((item, idx) => {
      const validChannel = (item.channel in CHANNEL_SPECS
        ? item.channel
        : baseline[idx]?.channel ?? 'meta') as keyof typeof CHANNEL_SPECS;
      const spec = CHANNEL_SPECS[validChannel];
      const budget = Math.max(0, Math.round(Number(item.budget) || 0));
      return {
        id: `rec_${validChannel}_llm_${idx}`,
        channel: validChannel,
        channelLabel: spec.label,
        isPaid: spec.isPaid,
        audience: String(item.audience || spec.defaultAudienceHint),
        reason: String(item.reason || spec.defaultReason),
        costPerRegistration: spec.costPerRegistration,
        budget,
        estimatedRegistrations: computeEstimatedRegistrations(budget, spec.costPerRegistration),
        selected: Boolean(item.selected),
      };
    });
  }

  async generateChannelCopy(
    brief: CampaignBrief,
    recommendation: CampaignRecommendation,
    variant = 0
  ): Promise<AdCopyContent> {
    this.assertConfigured();
    const spec = CHANNEL_SPECS[recommendation.channel];
    const baseUrl = `${INSTITUTION_DOMAIN}/events/${slugify(`${brief.program}-${brief.eventType}`)}`;

    const result = await this.callJson<{
      headline: string;
      description: string;
      bodyText: string;
      cta: string;
    }>(
      `Write compliant higher-education event ad copy for ${INSTITUTION_NAME}. NEVER guarantee admission, acceptance, scholarships, jobs, placement, or salary. Strictly obey max character limits: headline <= ${spec.limits.headline}, description <= ${spec.limits.description}, bodyText <= ${spec.limits.bodyText}. Return JSON with headline, description, bodyText, cta.`,
      `Channel: ${spec.label}. Variant: ${variant}. Audience: ${recommendation.audience}. Brief: ${JSON.stringify(brief)}`
    );

    return {
      kind: 'ad_copy',
      channel: recommendation.channel,
      headline: String(result.headline || ''),
      description: String(result.description || ''),
      bodyText: String(result.bodyText || ''),
      cta: String(result.cta || 'Register Now'),
      displayUrl: baseUrl,
    };
  }

  async generateLandingPage(
    brief: CampaignBrief,
    recommendations: CampaignRecommendation[],
    variant = 0
  ): Promise<LandingPageContent> {
    this.assertConfigured();
    const result = await this.callJson<Omit<LandingPageContent, 'kind'>>(
      `Write compliant event landing page JSON for ${INSTITUTION_NAME}. Never guarantee admission or career outcomes. Include headline (<=80 chars), subheadline (<=160 chars), heroBody (<=500 chars), eventSummary, highlights (array of 4 strings), ctaText (<=40 chars), disclaimer, slug.`,
      `Variant: ${variant}. Channels: ${recommendations.filter((r) => r.selected).map((r) => r.channelLabel).join(', ')}. Brief: ${JSON.stringify(brief)}`
    );

    return {
      kind: 'landing_page',
      headline: String(result.headline || brief.title),
      subheadline: String(result.subheadline || ''),
      heroBody: String(result.heroBody || ''),
      eventSummary: String(result.eventSummary || `${brief.eventType} · ${brief.dateTime}`),
      highlights: Array.isArray(result.highlights) ? result.highlights.map(String) : [],
      ctaText: String(result.ctaText || 'Reserve My Seat'),
      disclaimer: String(result.disclaimer || 'Informational event only; not an offer of admission.'),
      slug: String(result.slug || slugify(brief.title)),
    };
  }

  async generateRegistrationForm(
    brief: CampaignBrief,
    variant = 0
  ): Promise<RegistrationFormContent> {
    this.assertConfigured();
    const fallback = await this.templateHelper.generateRegistrationForm(brief, variant);

    const result = await this.callJson<{
      formTitle?: string;
      description?: string;
      submitLabel?: string;
    }>(
      `Write compliant registration form header copy JSON (formTitle, description, submitLabel) for ${INSTITUTION_NAME}. Never promise admission or career outcomes.`,
      `Variant: ${variant}. Brief: ${JSON.stringify(brief)}`
    );

    return {
      ...fallback,
      formTitle: String(result.formTitle || fallback.formTitle),
      description: String(result.description || fallback.description),
      submitLabel: String(result.submitLabel || fallback.submitLabel),
    };
  }
}
