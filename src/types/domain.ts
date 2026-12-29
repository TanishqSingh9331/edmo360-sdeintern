export type UserRole = 'MARKETING' | 'ADMISSIONS_ADVISOR';

export interface User {
  id: string;
  name: string;
  email: string;
  title: string;
  role: UserRole;
  department: string;
}

export type EventType =
  | 'Webinar'
  | 'Info Session'
  | 'Virtual Open House'
  | 'Campus Visit'
  | 'Workshop';

export type ChannelId =
  | 'google_search'
  | 'meta'
  | 'linkedin'
  | 'retargeting'
  | 'email'
  | 'organic_social';

export type GeneratorProvider = 'template' | 'llm';

export type CampaignStatus =
  | 'BRIEF'
  | 'RECOMMENDATIONS'
  | 'PLAN_APPROVED'
  | 'LAUNCHED';

export type AssetType = 'ad_copy' | 'landing_page' | 'registration_form';
export type AssetStatus = 'DRAFT' | 'APPROVED';

export interface CampaignBrief {
  eventType: EventType;
  program: string;
  title: string;
  dateTime: string; // ISO local datetime string or human-readable ISO string
  audience: string;
  registrationGoal: number;
  paidBudget: number;
}

export interface CampaignRecommendation {
  id: string;
  channel: ChannelId;
  channelLabel: string;
  isPaid: boolean;
  audience: string;
  reason: string;
  costPerRegistration: number;
  budget: number;
  estimatedRegistrations: number;
  selected: boolean;
}

export interface CheckIssue {
  code:
    | 'CHAR_LIMIT_EXCEEDED'
    | 'PROHIBITED_ADMISSION_CLAIM'
    | 'PROHIBITED_OUTCOME_CLAIM'
    | 'PROHIBITED_FINANCIAL_CLAIM'
    | 'MISSING_EMAIL_CONSENT'
    | 'EMPTY_REQUIRED_FIELD';
  severity: 'error';
  field: string;
  message: string;
  match?: string;
}

export interface AdCopyContent {
  kind: 'ad_copy';
  channel: ChannelId;
  headline: string;
  description: string;
  bodyText: string;
  cta: string;
  displayUrl: string;
}

export interface LandingPageContent {
  kind: 'landing_page';
  headline: string;
  subheadline: string;
  heroBody: string;
  eventSummary: string;
  highlights: string[];
  ctaText: string;
  disclaimer: string;
  slug: string;
}

export type FormFieldType = 'text' | 'email' | 'tel' | 'select' | 'consent';

export interface RegistrationFormField {
  id: string;
  name: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  purpose?: 'email_consent' | 'identity' | 'program' | 'contact';
  options?: string[];
  helperText?: string;
}

export interface RegistrationFormContent {
  kind: 'registration_form';
  formTitle: string;
  description: string;
  submitLabel: string;
  fields: RegistrationFormField[];
}

export type AssetContent =
  | AdCopyContent
  | LandingPageContent
  | RegistrationFormContent;

export interface CampaignAsset {
  id: string;
  type: AssetType;
  channel?: ChannelId;
  title: string;
  status: AssetStatus;
  provider: GeneratorProvider;
  variant: number;
  content: AssetContent;
  checkIssues: CheckIssue[];
  updatedAt: string;
  updatedBy: string;
  approvedAt?: string;
  approvedBy?: string;
}

export interface LiveCampaignItem {
  liveId: string;
  channel: ChannelId | 'landing_page' | 'registration_form';
  label: string;
  status: 'LIVE';
  url: string;
  budget: number;
  estimatedRegistrations: number;
  launchedAt: string;
}

export interface CampaignLaunchRecord {
  launchedAt: string;
  launchedBy: string;
  totalBudget: number;
  totalEstimatedRegistrations: number;
  items: LiveCampaignItem[];
}

export interface Campaign {
  id: string;
  institution: string;
  status: CampaignStatus;
  brief: CampaignBrief;
  recommendations: CampaignRecommendation[];
  assets: CampaignAsset[];
  launch?: CampaignLaunchRecord;
  provider: GeneratorProvider;
  planApprovedAt?: string;
  planApprovedBy?: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

export type AuditAction =
  | 'BRIEF_CREATED'
  | 'RECOMMENDATIONS_GENERATED'
  | 'RECOMMENDATION_UPDATED'
  | 'PLAN_APPROVED'
  | 'DRAFTS_GENERATED'
  | 'ASSET_EDITED'
  | 'ASSET_REGENERATED'
  | 'ASSET_APPROVED'
  | 'ASSET_APPROVAL_BLOCKED'
  | 'CAMPAIGN_LAUNCHED'
  | 'CAMPAIGN_DELETED';

export interface AuditEntry {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: UserRole;
  action: AuditAction;
  campaignId: string;
  campaignTitle: string;
  entityType: 'campaign' | 'recommendation' | 'asset' | 'launch';
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
}

export interface ChatPendingConfirmation {
  id: string;
  action: 'approve_plan' | 'approve_asset' | 'approve_all_assets' | 'launch_campaign';
  campaignId: string;
  assetId?: string;
  title: string;
  description: string;
  items?: Array<{ id: string; label: string; blocked?: boolean; reason?: string }>;
  confirmLabel: string;
}

export interface ChatMessageResponse {
  reply: string;
  campaignId?: string;
  campaign?: Campaign;
  executedActions: string[];
  pendingConfirmation?: ChatPendingConfirmation;
  providerUsed: 'rule-based' | 'llm';
}

export interface DatabaseState {
  campaigns: Campaign[];
  auditLogs: AuditEntry[];
}
