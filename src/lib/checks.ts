import type {
  AdCopyContent,
  Campaign,
  CampaignAsset,
  CheckIssue,
  LandingPageContent,
  RegistrationFormContent,
} from '@/types/domain';
import { CHANNEL_SPECS, LANDING_PAGE_LIMITS } from './constants';

interface ClaimRule {
  code: 'PROHIBITED_ADMISSION_CLAIM' | 'PROHIBITED_OUTCOME_CLAIM' | 'PROHIBITED_FINANCIAL_CLAIM';
  pattern: RegExp;
  label: string;
}

const PROHIBITED_CLAIM_RULES: ClaimRule[] = [
  {
    code: 'PROHIBITED_ADMISSION_CLAIM',
    pattern:
      /\b(guarantee[sd]?\s+(your\s+)?(admission|acceptance|enrollment|entry|spot|seat)|promise[sd]?\s+(you\s+)?(admission|acceptance)|automatic\s+(admission|acceptance)|100%\s+(admission|acceptance)|everyone\s+(is|gets)\s+(admitted|accepted)|definitely\s+(be\s+)?(admitted|accepted)|assured\s+(admission|acceptance)|no\s+rejection|skip\s+admissions)\b/gi,
    label: 'Admission guarantee is prohibited under higher-ed marketing compliance.',
  },
  {
    code: 'PROHIBITED_OUTCOME_CLAIM',
    pattern:
      /\b(guarantee[sd]?\s+(you\s+)?(a\s+)?(job|career|employment|placement|salary|income|promotion|raise|internship|roi)|100%\s+(job\s+)?placement|promise[sd]?\s+(you\s+)?(a\s+)?(job|career|salary|placement|employment|promotion)|assured\s+(job|salary|employment|placement|career)|definitely\s+(get\s+hired|land\s+a\s+job|earn\s+\$?\d+)|will\s+certainly\s+(get\s+hired|double\s+your\s+salary))\b/gi,
    label: 'Promising specific employment, placement, or salary outcomes is prohibited.',
  },
  {
    code: 'PROHIBITED_FINANCIAL_CLAIM',
    pattern:
      /\b(guarantee[sd]?\s+(a\s+)?(scholarship|financial\s+aid|funding|grant|free\s+tuition|full\s+ride)|promise[sd]?\s+(a\s+)?(scholarship|financial\s+aid|free\s+tuition))\b/gi,
    label: 'Promising guaranteed scholarships or financial aid is prohibited.',
  },
];

function checkProhibitedClaims(field: string, text: string): CheckIssue[] {
  const issues: CheckIssue[] = [];
  if (!text) return issues;

  const seenMatches = new Set<string>();
  for (const rule of PROHIBITED_CLAIM_RULES) {
    rule.pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = rule.pattern.exec(text)) !== null) {
      const phrase = match[0];
      const key = `${rule.code}:${field}:${phrase.toLowerCase()}`;
      if (seenMatches.has(key)) continue;
      seenMatches.add(key);
      issues.push({
        code: rule.code,
        severity: 'error',
        field,
        match: phrase,
        message: `${rule.label} Found: "${phrase}".`,
      });
    }
  }
  return issues;
}

function checkMaxLength(
  field: string,
  label: string,
  value: string,
  maxLength: number,
  channelName: string
): CheckIssue[] {
  const issues: CheckIssue[] = [];
  const trimmed = value ?? '';
  if (!trimmed.trim()) {
    issues.push({
      code: 'EMPTY_REQUIRED_FIELD',
      severity: 'error',
      field,
      message: `${label} cannot be empty.`,
    });
    return issues;
  }
  if (trimmed.length > maxLength) {
    issues.push({
      code: 'CHAR_LIMIT_EXCEEDED',
      severity: 'error',
      field,
      match: `${trimmed.length}/${maxLength}`,
      message: `${channelName} ${label.toLowerCase()} exceeds ${maxLength} characters (currently ${trimmed.length}).`,
    });
  }
  return issues;
}

export function checkAdCopyContent(content: AdCopyContent): CheckIssue[] {
  const spec = CHANNEL_SPECS[content.channel];
  const issues: CheckIssue[] = [];

  issues.push(
    ...checkMaxLength('headline', 'Headline', content.headline, spec.limits.headline, spec.label),
    ...checkMaxLength(
      'description',
      'Description',
      content.description,
      spec.limits.description,
      spec.label
    ),
    ...checkMaxLength('bodyText', 'Body text', content.bodyText, spec.limits.bodyText, spec.label),
    ...checkMaxLength('cta', 'Call to action', content.cta, 32, spec.label)
  );

  issues.push(
    ...checkProhibitedClaims('headline', content.headline),
    ...checkProhibitedClaims('description', content.description),
    ...checkProhibitedClaims('bodyText', content.bodyText),
    ...checkProhibitedClaims('cta', content.cta)
  );

  return issues;
}

export function checkLandingPageContent(content: LandingPageContent): CheckIssue[] {
  const issues: CheckIssue[] = [];

  issues.push(
    ...checkMaxLength(
      'headline',
      'Headline',
      content.headline,
      LANDING_PAGE_LIMITS.headline,
      'Landing page'
    ),
    ...checkMaxLength(
      'subheadline',
      'Subheadline',
      content.subheadline,
      LANDING_PAGE_LIMITS.subheadline,
      'Landing page'
    ),
    ...checkMaxLength(
      'heroBody',
      'Hero copy',
      content.heroBody,
      LANDING_PAGE_LIMITS.heroBody,
      'Landing page'
    ),
    ...checkMaxLength(
      'ctaText',
      'CTA button text',
      content.ctaText,
      LANDING_PAGE_LIMITS.ctaText,
      'Landing page'
    )
  );

  issues.push(
    ...checkProhibitedClaims('headline', content.headline),
    ...checkProhibitedClaims('subheadline', content.subheadline),
    ...checkProhibitedClaims('heroBody', content.heroBody),
    ...checkProhibitedClaims('eventSummary', content.eventSummary),
    ...checkProhibitedClaims('ctaText', content.ctaText),
    ...checkProhibitedClaims('disclaimer', content.disclaimer)
  );

  content.highlights.forEach((item, idx) => {
    issues.push(...checkProhibitedClaims(`highlights[${idx}]`, item));
  });

  return issues;
}

export function hasEmailConsentField(content: RegistrationFormContent): boolean {
  return content.fields.some((field) => {
    if (field.type !== 'consent') return false;
    if (field.purpose === 'email_consent') return true;
    const text = `${field.id} ${field.name} ${field.label}`.toLowerCase();
    return text.includes('email') && (text.includes('consent') || text.includes('agree') || text.includes('opt') || text.includes('receive'));
  });
}

export function checkRegistrationFormContent(content: RegistrationFormContent): CheckIssue[] {
  const issues: CheckIssue[] = [];

  if (!content.formTitle?.trim()) {
    issues.push({
      code: 'EMPTY_REQUIRED_FIELD',
      severity: 'error',
      field: 'formTitle',
      message: 'Form title cannot be empty.',
    });
  }

  if (!hasEmailConsentField(content)) {
    issues.push({
      code: 'MISSING_EMAIL_CONSENT',
      severity: 'error',
      field: 'fields',
      message:
        'Registration form must include an email-consent checkbox field (CAN-SPAM / privacy compliance).',
    });
  }

  issues.push(
    ...checkProhibitedClaims('formTitle', content.formTitle),
    ...checkProhibitedClaims('description', content.description),
    ...checkProhibitedClaims('submitLabel', content.submitLabel)
  );

  content.fields.forEach((f, idx) => {
    issues.push(...checkProhibitedClaims(`fields[${idx}].label`, f.label));
    if (f.helperText) {
      issues.push(...checkProhibitedClaims(`fields[${idx}].helperText`, f.helperText));
    }
  });

  return issues;
}

export function runAssetChecks(asset: Pick<CampaignAsset, 'content'>): CheckIssue[] {
  switch (asset.content.kind) {
    case 'ad_copy':
      return checkAdCopyContent(asset.content);
    case 'landing_page':
      return checkLandingPageContent(asset.content);
    case 'registration_form':
      return checkRegistrationFormContent(asset.content);
  }
}

export function canLaunchCampaign(campaign: Campaign): {
  ready: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];

  if (campaign.status === 'LAUNCHED') {
    reasons.push('This campaign has already been launched.');
    return { ready: false, reasons };
  }

  if (campaign.status !== 'PLAN_APPROVED') {
    reasons.push('The campaign plan must be approved before launching.');
  }

  if (!campaign.assets.length) {
    reasons.push('No campaign assets have been generated yet.');
  }

  const unapproved = campaign.assets.filter((a) => a.status !== 'APPROVED');
  if (unapproved.length > 0) {
    reasons.push(
      `${unapproved.length} asset${unapproved.length === 1 ? ' is' : 's are'} not yet approved (${unapproved
        .map((a) => a.title)
        .join(', ')}).`
    );
  }

  for (const asset of campaign.assets) {
    const freshIssues = runAssetChecks(asset);
    if (freshIssues.length > 0) {
      reasons.push(
        `${asset.title} has ${freshIssues.length} compliance issue${
          freshIssues.length === 1 ? '' : 's'
        }: ${freshIssues[0].message}`
      );
    }
  }

  return {
    ready: reasons.length === 0,
    reasons,
  };
}
