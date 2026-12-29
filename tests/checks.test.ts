import { describe, expect, it } from 'vitest';
import {
  checkAdCopyContent,
  checkLandingPageContent,
  checkRegistrationFormContent,
  runAssetChecks,
} from '@/lib/checks';
import type {
  AdCopyContent,
  LandingPageContent,
  RegistrationFormContent,
} from '@/types/domain';

describe('Step 4 Compliance Checks', () => {
  const validGoogleAd: AdCopyContent = {
    kind: 'ad_copy',
    channel: 'google_search',
    headline: 'Online MBA Webinar Jan 14', // 25 chars <= 30
    description: 'Meet Connected University faculty live to explore curriculum, pacing, and admissions.', // 85 chars <= 90
    bodyText: 'Join our live interactive webinar with Online MBA faculty and advisors.',
    cta: 'Register Free',
    displayUrl: 'connected.example.edu/events/mba',
  };

  it('passes a compliant Google Search ad within 30/90 limits', () => {
    const issues = checkAdCopyContent(validGoogleAd);
    expect(issues).toHaveLength(0);
  });

  it('blocks Google Search headline exceeding 30 characters', () => {
    const ad: AdCopyContent = {
      ...validGoogleAd,
      headline: 'Join Our Connected University Online MBA Webinar', // > 30
    };
    const issues = checkAdCopyContent(ad);
    expect(issues.some((i) => i.code === 'CHAR_LIMIT_EXCEEDED' && i.field === 'headline')).toBe(
      true
    );
  });

  it('blocks Google Search description exceeding 90 characters', () => {
    const ad: AdCopyContent = {
      ...validGoogleAd,
      description:
        'This description is intentionally much longer than ninety characters so the compliance engine blocks approval immediately.',
    };
    const issues = checkAdCopyContent(ad);
    expect(
      issues.some((i) => i.code === 'CHAR_LIMIT_EXCEEDED' && i.field === 'description')
    ).toBe(true);
  });

  it('blocks copy promising guaranteed admission', () => {
    const ad: AdCopyContent = {
      ...validGoogleAd,
      description: 'Attend live for guaranteed admission into the Online MBA program.',
    };
    const issues = checkAdCopyContent(ad);
    expect(issues.some((i) => i.code === 'PROHIBITED_ADMISSION_CLAIM')).toBe(true);
  });

  it('blocks copy promising job placement or salary outcomes', () => {
    const lp: LandingPageContent = {
      kind: 'landing_page',
      headline: 'MS Data Science Open House',
      subheadline: 'Join us on January 21 with 100% job placement after graduation.',
      heroBody: 'We promise you a job and assured salary upon completing the degree.',
      eventSummary: 'Virtual Open House · Jan 21',
      highlights: ['Meet faculty', 'Explore projects'],
      ctaText: 'Register Now',
      disclaimer: 'Informational event only.',
      slug: 'ms-data-science',
    };
    const issues = checkLandingPageContent(lp);
    expect(issues.some((i) => i.code === 'PROHIBITED_OUTCOME_CLAIM')).toBe(true);
  });

  it('blocks registration form missing an email-consent field', () => {
    const form: RegistrationFormContent = {
      kind: 'registration_form',
      formTitle: 'Webinar Registration',
      description: 'Register for the upcoming event.',
      submitLabel: 'Submit',
      fields: [
        {
          id: 'fld_email',
          name: 'email',
          label: 'Email Address',
          type: 'email',
          required: true,
          purpose: 'contact',
        },
      ],
    };
    const issues = checkRegistrationFormContent(form);
    expect(issues.some((i) => i.code === 'MISSING_EMAIL_CONSENT')).toBe(true);
  });

  it('passes registration form containing a valid email-consent checkbox field', () => {
    const form: RegistrationFormContent = {
      kind: 'registration_form',
      formTitle: 'Webinar Registration',
      description: 'Register for the upcoming event.',
      submitLabel: 'Submit',
      fields: [
        {
          id: 'fld_email',
          name: 'email',
          label: 'Email Address',
          type: 'email',
          required: true,
          purpose: 'contact',
        },
        {
          id: 'fld_consent',
          name: 'emailConsent',
          label: 'I consent to receive event emails from Connected University.',
          type: 'consent',
          required: true,
          purpose: 'email_consent',
        },
      ],
    };
    expect(runAssetChecks({ content: form })).toHaveLength(0);
  });
});
