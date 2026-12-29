import { z } from 'zod';
import { EVENT_TYPES } from './constants';

export const providerSchema = z.enum(['template', 'llm']).optional();

export const briefSchema = z.object({
  eventType: z.enum(EVENT_TYPES as [string, ...string[]]),
  program: z.string().trim().min(2, 'Program is required').max(120),
  title: z.string().trim().min(3, 'Event title must be at least 3 characters').max(140),
  dateTime: z.string().trim().min(4, 'Date and time is required').max(64),
  audience: z.string().trim().min(3, 'Target audience is required').max(260),
  registrationGoal: z.coerce
    .number()
    .int('Registration goal must be a whole number')
    .min(5, 'Registration goal must be at least 5')
    .max(50000, 'Registration goal is unrealistically high'),
  paidBudget: z.coerce
    .number()
    .finite()
    .min(0, 'Paid budget cannot be negative')
    .max(1000000, 'Paid budget exceeds planner cap'),
});

export const createCampaignSchema = z.object({
  brief: briefSchema,
  provider: providerSchema,
});

export const updateRecommendationSchema = z
  .object({
    selected: z.boolean().optional(),
    budget: z.coerce.number().finite().min(0).max(1000000).optional(),
  })
  .refine((v) => v.selected !== undefined || v.budget !== undefined, {
    message: 'At least one field (selected or budget) must be provided.',
  });

export const adCopyContentSchema = z.object({
  kind: z.literal('ad_copy'),
  channel: z.enum(['google_search', 'meta', 'linkedin', 'retargeting', 'email', 'organic_social']),
  headline: z.string().max(200),
  description: z.string().max(400),
  bodyText: z.string().max(1500),
  cta: z.string().max(80),
  displayUrl: z.string().max(160),
});

export const landingPageContentSchema = z.object({
  kind: z.literal('landing_page'),
  headline: z.string().max(240),
  subheadline: z.string().max(400),
  heroBody: z.string().max(1500),
  eventSummary: z.string().max(500),
  highlights: z.array(z.string().max(300)).min(1).max(8),
  ctaText: z.string().max(100),
  disclaimer: z.string().max(500),
  slug: z.string().max(120),
});

export const formFieldSchema = z.object({
  id: z.string().min(1).max(60),
  name: z.string().min(1).max(60),
  label: z.string().min(1).max(240),
  type: z.enum(['text', 'email', 'tel', 'select', 'consent']),
  required: z.boolean(),
  purpose: z.enum(['email_consent', 'identity', 'program', 'contact']).optional(),
  options: z.array(z.string().max(120)).optional(),
  helperText: z.string().max(300).optional(),
});

export const registrationFormContentSchema = z.object({
  kind: z.literal('registration_form'),
  formTitle: z.string().max(160),
  description: z.string().max(500),
  submitLabel: z.string().max(80),
  fields: z.array(formFieldSchema).min(1).max(16),
});

export const assetContentSchema = z.discriminatedUnion('kind', [
  adCopyContentSchema,
  landingPageContentSchema,
  registrationFormContentSchema,
]);

export const editAssetSchema = z.object({
  content: assetContentSchema,
});

export const launchCampaignSchema = z.object({
  confirmed: z.boolean(),
});

export const chatRequestSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty').max(600),
  activeCampaignId: z.string().optional(),
  provider: providerSchema,
});
