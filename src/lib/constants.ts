import type { ChannelId, EventType, User } from '@/types/domain';

export const INSTITUTION_NAME = 'Connected University';
export const INSTITUTION_DOMAIN = 'connected.example.edu';

export const DEMO_USERS: User[] = [
  {
    id: 'usr_maya_chen',
    name: 'Maya Chen',
    email: 'maya.chen@connected.example.edu',
    title: 'Director of Enrollment Marketing',
    role: 'MARKETING',
    department: 'Enrollment Marketing',
  },
  {
    id: 'usr_jordan_patel',
    name: 'Jordan Patel',
    email: 'jordan.patel@connected.example.edu',
    title: 'Senior Admissions Advisor',
    role: 'ADMISSIONS_ADVISOR',
    department: 'Admissions Counseling',
  },
];

export const EVENT_TYPES: EventType[] = [
  'Webinar',
  'Info Session',
  'Virtual Open House',
  'Campus Visit',
  'Workshop',
];

export const PROGRAMS: string[] = [
  'Online MBA',
  'MS Data Science',
  'MS Cybersecurity',
  'BS Computer Science',
  'Master of Public Health',
  'MS Artificial Intelligence',
];

export interface ChannelSpec {
  id: ChannelId;
  label: string;
  shortLabel: string;
  isPaid: boolean;
  costPerRegistration: number;
  defaultShare: number; // share of paid budget
  defaultAudienceHint: string;
  defaultReason: string;
  limits: {
    headline: number;
    description: number;
    bodyText: number;
  };
  limitNote: string;
  accentColor: string;
}

export const CHANNEL_SPECS: Record<ChannelId, ChannelSpec> = {
  google_search: {
    id: 'google_search',
    label: 'Google Search',
    shortLabel: 'Google',
    isPaid: true,
    costPerRegistration: 55,
    defaultShare: 0.30,
    defaultAudienceHint: 'High-intent prospects actively searching degree programs and events',
    defaultReason:
      'Captures bottom-funnel demand from prospective students already comparing accredited programs.',
    limits: {
      headline: 30,
      description: 90,
      bodyText: 180,
    },
    limitNote: 'Google Responsive Search Ads enforce 30-char headlines and 90-char descriptions.',
    accentColor: '#2563eb',
  },
  meta: {
    id: 'meta',
    label: 'Meta (Instagram & Facebook)',
    shortLabel: 'Meta',
    isPaid: true,
    costPerRegistration: 42,
    defaultShare: 0.25,
    defaultAudienceHint: 'Lookalike audiences matching enrolled students and career switchers',
    defaultReason:
      'Drives efficient event discovery and high-volume registrations with visual event reminders.',
    limits: {
      headline: 40,
      description: 90,
      bodyText: 125,
    },
    limitNote: 'Recommended Meta ad specs: 40-char headline, 90-char link description, 125-char primary text.',
    accentColor: '#4f46e5',
  },
  linkedin: {
    id: 'linkedin',
    label: 'LinkedIn Sponsored Content',
    shortLabel: 'LinkedIn',
    isPaid: true,
    costPerRegistration: 85,
    defaultShare: 0.25,
    defaultAudienceHint: 'Working professionals (3–10 yrs exp.) filtered by title, industry, and degree',
    defaultReason:
      'Highest lead quality for graduate and career-advancing cohorts seeking flexible formats.',
    limits: {
      headline: 70,
      description: 120,
      bodyText: 150,
    },
    limitNote: 'LinkedIn Sponsored Content keeps headlines concise (≤70 chars) and intro copy crisp (≤150 chars).',
    accentColor: '#0284c7',
  },
  retargeting: {
    id: 'retargeting',
    label: 'Display & Social Retargeting',
    shortLabel: 'Retargeting',
    isPaid: true,
    costPerRegistration: 30,
    defaultShare: 0.12,
    defaultAudienceHint: 'Recent program page visitors and incomplete inquiry-form starters (last 30 days)',
    defaultReason:
      'Lowest paid cost per registration by re-engaging warm prospects who already know Connected University.',
    limits: {
      headline: 30,
      description: 90,
      bodyText: 120,
    },
    limitNote: 'Compact display banners require headlines ≤30 chars and descriptions ≤90 chars.',
    accentColor: '#7c3aed',
  },
  email: {
    id: 'email',
    label: 'Nurture Email Sequence',
    shortLabel: 'Email',
    isPaid: false,
    costPerRegistration: 15,
    defaultShare: 0.05,
    defaultAudienceHint: 'Opted-in CRM inquiry pool with matching program interest and no event RSVP yet',
    defaultReason:
      'Converts warm, consented inquiries efficiently using personalized faculty and agenda highlights.',
    limits: {
      headline: 60,
      description: 90,
      bodyText: 600,
    },
    limitNote: 'Subject line ≤60 chars, preheader ≤90 chars to avoid inbox truncation on mobile.',
    accentColor: '#059669',
  },
  organic_social: {
    id: 'organic_social',
    label: 'Organic Social & Alumni',
    shortLabel: 'Organic',
    isPaid: false,
    costPerRegistration: 20,
    defaultShare: 0.03,
    defaultAudienceHint: 'University followers, student ambassadors, and regional alumni groups',
    defaultReason:
      'Builds authentic social proof and extends reach via faculty reshares and ambassador posts.',
    limits: {
      headline: 70,
      description: 140,
      bodyText: 280,
    },
    limitNote: 'Post body ≤280 chars for clean cross-posting across X, LinkedIn, and Instagram captions.',
    accentColor: '#d97706',
  },
};

export const LANDING_PAGE_LIMITS = {
  headline: 80,
  subheadline: 160,
  heroBody: 500,
  ctaText: 40,
};

export const DEFAULT_CHANNEL_ORDER: ChannelId[] = [
  'google_search',
  'meta',
  'linkedin',
  'retargeting',
  'email',
  'organic_social',
];
