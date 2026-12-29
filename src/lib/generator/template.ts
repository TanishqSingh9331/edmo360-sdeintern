import crypto from 'crypto';
import type {
  AdCopyContent,
  CampaignBrief,
  CampaignRecommendation,
  ChannelId,
  LandingPageContent,
  RegistrationFormContent,
} from '@/types/domain';
import {
  CHANNEL_SPECS,
  DEFAULT_CHANNEL_ORDER,
  INSTITUTION_DOMAIN,
  INSTITUTION_NAME,
} from '@/lib/constants';
import {
  computeEstimatedRegistrations,
  formatEventDateTime,
  formatShortDate,
  slugify,
  truncateClean,
} from '@/lib/format';
import type { ContentGenerator } from './types';

function shortProgram(program: string): string {
  const map: Record<string, string> = {
    'Online MBA': 'Online MBA',
    'MS Data Science': 'MS Data Sci',
    'MS Cybersecurity': 'MS Cybersec',
    'BS Computer Science': 'BS CS',
    'Master of Public Health': 'MPH',
    'MS Artificial Intelligence': 'MS AI',
  };
  return map[program] ?? truncateClean(program, 14);
}

function makeRecId(channel: ChannelId): string {
  return `rec_${channel}_${crypto.randomBytes(3).toString('hex')}`;
}

export class TemplateGenerator implements ContentGenerator {
  public readonly name = 'template' as const;
  public readonly label = 'Template Generator (Offline)';
  public readonly isAvailable = true;

  async generateRecommendations(brief: CampaignBrief): Promise<CampaignRecommendation[]> {
    const budget = Math.max(0, Math.round(brief.paidBudget));
    const isGrad = /mba|ms |master|mph|phd/i.test(brief.program);

    const channels: ChannelId[] = DEFAULT_CHANNEL_ORDER;
    const paidChannels: ChannelId[] = ['google_search', 'meta', 'linkedin', 'retargeting'];

    // Normalize paid shares so selected paid defaults sum cleanly to brief.paidBudget
    const paidShareSum = paidChannels.reduce((acc, ch) => acc + CHANNEL_SPECS[ch].defaultShare, 0);
    let remainingPaid = budget;

    const recs: CampaignRecommendation[] = channels.map((channel) => {
      const spec = CHANNEL_SPECS[channel];
      let allocated = 0;

      if (spec.isPaid) {
        if (channel === 'retargeting') {
          allocated = Math.max(0, remainingPaid);
        } else {
          const share = spec.defaultShare / paidShareSum;
          allocated = Math.round((budget * share) / 50) * 50;
          if (allocated > remainingPaid) allocated = remainingPaid;
          remainingPaid -= allocated;
        }
      } else {
        // Assign a modest operational/creative allocation for organic & CRM email
        // so estimatedRegistrations = floor(budget / CPR) remains transparent and editable
        allocated = channel === 'email' ? 300 : 200;
      }

      const audience = buildAudience(channel, brief, isGrad);
      const reason = buildReason(channel, brief, isGrad);

      return {
        id: makeRecId(channel),
        channel,
        channelLabel: spec.label,
        isPaid: spec.isPaid,
        audience,
        reason,
        costPerRegistration: spec.costPerRegistration,
        budget: allocated,
        estimatedRegistrations: computeEstimatedRegistrations(allocated, spec.costPerRegistration),
        selected: channel === 'google_search' || channel === 'meta' || channel === 'email' || (isGrad && channel === 'linkedin'),
      };
    });

    return recs;
  }

  async generateChannelCopy(
    brief: CampaignBrief,
    recommendation: CampaignRecommendation,
    variant = 0
  ): Promise<AdCopyContent> {
    const idx = Math.abs(variant) % 3;
    const progShort = shortProgram(brief.program);
    const shortDate = formatShortDate(brief.dateTime);
    const fullDate = formatEventDateTime(brief.dateTime);
    const slug = slugify(`${brief.program}-${brief.eventType}`);
    const baseUrl = `${INSTITUTION_DOMAIN}/events/${slug}`;
    const eventLower = brief.eventType.toLowerCase();

    switch (recommendation.channel) {
      case 'google_search': {
        const headlines = [
          `${progShort} ${brief.eventType}`,
          `Join ${progShort} on ${shortDate}`,
          `Explore Our ${progShort}`,
        ];
        const descriptions = [
          `Attend the ${brief.program} ${eventLower} on ${shortDate}. Meet faculty & explore curriculum.`,
          `Join ${INSTITUTION_NAME} live on ${shortDate} to learn about admissions, format & Q&A.`,
          `Discover the ${brief.program} experience. Live ${eventLower} with advisors on ${shortDate}.`,
        ];
        const bodies = [
          `Get your questions answered directly by ${INSTITUTION_NAME} faculty and enrollment advisors during "${brief.title}" on ${fullDate}.`,
          `Designed for ${brief.audience}. Walk through coursework, flexibility, tuition options, and application steps live.`,
          `Reserve your free seat for the ${brief.program} ${eventLower} and review sample syllabi with program leadership.`,
        ];
        return {
          kind: 'ad_copy',
          channel: 'google_search',
          headline: truncateClean(headlines[idx], 30),
          description: truncateClean(descriptions[idx], 90),
          bodyText: bodies[idx],
          cta: ['Save Your Seat', 'Register Free', 'RSVP Today'][idx],
          displayUrl: baseUrl,
        };
      }

      case 'meta': {
        const headlines = [
          `${progShort} Live ${brief.eventType}`,
          `Inside Our ${progShort} (${shortDate})`,
          `Meet ${progShort} Faculty Live`,
        ];
        const descriptions = [
          `Live ${eventLower} on ${shortDate}. Explore coursework, schedule, and admissions tips.`,
          `Connect with ${INSTITUTION_NAME} faculty and students. Free online registration open.`,
          `See how our ${brief.program} fits your schedule. RSVP for ${shortDate}.`,
        ];
        const bodies = [
          `Curious about the ${brief.program}? Join "${brief.title}" on ${shortDate} to hear from faculty and explore next steps.`,
          `Built for ${brief.audience}. Attend our ${eventLower} on ${shortDate} for curriculum details and live Q&A.`,
          `Thinking about advancing your education? Save a seat for ${INSTITUTION_NAME}'s ${brief.program} ${eventLower}.`,
        ];
        return {
          kind: 'ad_copy',
          channel: 'meta',
          headline: truncateClean(headlines[idx], 40),
          description: truncateClean(descriptions[idx], 90),
          bodyText: truncateClean(bodies[idx], 125),
          cta: ['Register Now', 'Learn More', 'Reserve Seat'][idx],
          displayUrl: baseUrl,
        };
      }

      case 'linkedin': {
        const headlines = [
          `${brief.program} ${brief.eventType} — ${shortDate}`,
          `Explore ${INSTITUTION_NAME}'s ${brief.program} Live`,
          `${brief.title} | Connected University`,
        ];
        const descriptions = [
          `Connect with faculty and enrollment advisors on ${fullDate}. Review flexible study tracks and application timelines.`,
          `Get a candid look at the ${brief.program} curriculum, peer network, and capstone projects during our live session.`,
          `Built for ${brief.audience}. Join our upcoming ${eventLower} to ask detailed admissions and tuition questions.`,
        ];
        const bodies = [
          `Considering a ${brief.program}? Join ${INSTITUTION_NAME} on ${shortDate} for "${brief.title}" with live faculty Q&A.`,
          `Hear directly from ${brief.program} directors about coursework, cohort flexibility, and admissions guidance on ${shortDate}.`,
          `Advance your knowledge with a flexible program. Register for the ${brief.program} ${eventLower} happening ${shortDate}.`,
        ];
        return {
          kind: 'ad_copy',
          channel: 'linkedin',
          headline: truncateClean(headlines[idx], 70),
          description: truncateClean(descriptions[idx], 120),
          bodyText: truncateClean(bodies[idx], 150),
          cta: ['Register Free', 'Save My Spot', 'Attend Event'][idx],
          displayUrl: baseUrl,
        };
      }

      case 'retargeting': {
        const headlines = [
          `Still Exploring ${progShort}?`,
          `RSVP for ${shortDate} Event`,
          `Finish Your ${progShort} RSVP`,
        ];
        const descriptions = [
          `Seats are open for our ${brief.program} ${eventLower} on ${shortDate}. Join live Q&A.`,
          `You visited our ${brief.program} page—join faculty live on ${shortDate} to learn more.`,
          `Bring your admissions questions to "${brief.title}" on ${shortDate}. Register free.`,
        ];
        const bodies = [
          `Pick up where you left off. Join ${INSTITUTION_NAME}'s upcoming ${brief.program} ${eventLower} on ${fullDate}.`,
          `Still comparing programs? A 45-minute live session covers curriculum, timelines, and student support.`,
          `Don't miss the chance to connect directly with advisors before the next application review cycle.`,
        ];
        return {
          kind: 'ad_copy',
          channel: 'retargeting',
          headline: truncateClean(headlines[idx], 30),
          description: truncateClean(descriptions[idx], 90),
          bodyText: truncateClean(bodies[idx], 120),
          cta: ['Complete RSVP', 'Save Your Seat', 'Join Live'][idx],
          displayUrl: baseUrl,
        };
      }

      case 'email': {
        const subjects = [
          `You're invited: ${brief.program} ${brief.eventType} (${shortDate})`,
          `Join faculty live for ${brief.title}`,
          `Quick reminder: ${brief.program} Q&A on ${shortDate}`,
        ];
        const preheaders = [
          `Meet Connected University faculty and explore the curriculum during our live session.`,
          `Reserve your seat for ${fullDate} and review admissions timelines with advisors.`,
          `Live agenda overview, capstone preview, and open Q&A included.`,
        ];
        const bodies = [
          `Hi there,\n\nWe're hosting "${brief.title}" on ${fullDate} for prospective ${brief.program} students. You'll meet faculty, preview the learning format, and have time for live Q&A with our admissions team.\n\nNo preparation needed—just bring your questions.\n\nWarm regards,\nConnected University Enrollment Team\n${baseUrl}`,
          `Hello,\n\nIf you've been exploring ${brief.program}, our ${eventLower} on ${fullDate} is a practical way to see whether the program fits your goals and schedule.\n\nTopics include core coursework, time commitment, tuition planning, and how our holistic application review works.\n\nWe look forward to seeing you there,\nConnected University Admissions\n${baseUrl}`,
          `Hi there,\n\nJust a quick invite to our upcoming ${brief.program} ${eventLower} on ${fullDate}. Faculty and current student ambassadors will share what to expect in your first term and answer questions live.\n\nSave your spot below.\n\nBest,\nConnected University\n${baseUrl}`,
        ];
        return {
          kind: 'ad_copy',
          channel: 'email',
          headline: truncateClean(subjects[idx], 60),
          description: truncateClean(preheaders[idx], 90),
          bodyText: bodies[idx],
          cta: ['Reserve My Spot', 'RSVP Now', 'View Event Details'][idx],
          displayUrl: baseUrl,
        };
      }

      case 'organic_social': {
        const headlines = [
          `Join our ${brief.program} ${brief.eventType}`,
          `Faculty spotlight + live Q&A: ${brief.program}`,
          `Mark your calendar for ${shortDate}: ${brief.title}`,
        ];
        const descriptions = [
          `Hosted by Connected University on ${shortDate}. Free registration open to prospective students and friends.`,
          `Explore the curriculum, ask real questions, and hear student perspectives at our upcoming ${eventLower}.`,
          `Curious how our ${brief.program} works? Join us live on ${fullDate}.`,
        ];
        const bodies = [
          `Curious about our ${brief.program}? Join "${brief.title}" on ${shortDate} to meet faculty, preview courses, and ask admissions questions live. Free to attend! Register: ${baseUrl} #ConnectedUniversity`,
          `Thinking about your next academic chapter? Our ${brief.program} ${eventLower} on ${shortDate} brings faculty and student ambassadors together for an open conversation. RSVP: ${baseUrl}`,
          `Save the date (${shortDate})! We're going live for "${brief.title}" — an interactive look at the ${brief.program} experience at ${INSTITUTION_NAME}. Link to join: ${baseUrl}`,
        ];
        return {
          kind: 'ad_copy',
          channel: 'organic_social',
          headline: truncateClean(headlines[idx], 70),
          description: truncateClean(descriptions[idx], 140),
          bodyText: truncateClean(bodies[idx], 280),
          cta: ['Register Free', 'Learn More', 'Join the Event'][idx],
          displayUrl: baseUrl,
        };
      }
    }
  }

  async generateLandingPage(
    brief: CampaignBrief,
    recommendations: CampaignRecommendation[],
    variant = 0
  ): Promise<LandingPageContent> {
    const idx = Math.abs(variant) % 3;
    const fullDate = formatEventDateTime(brief.dateTime);
    const shortDate = formatShortDate(brief.dateTime);
    const slug = slugify(`${brief.program}-${brief.eventType}-${shortDate}`);

    const headlines = [
      `${brief.title}`,
      `Explore ${brief.program} at ${INSTITUTION_NAME}`,
      `Live ${brief.eventType}: ${brief.program}`,
    ];
    const subheadlines = [
      `Join faculty and enrollment advisors on ${fullDate} for an interactive look at our ${brief.program} curriculum and admissions process.`,
      `Designed for ${brief.audience}. Preview courses, flexible scheduling, and tuition planning options during this free ${brief.eventType.toLowerCase()}.`,
      `Hear directly from program leadership on ${shortDate} and bring your questions for an open live Q&A session.`,
    ];
    const heroBodies = [
      `Whether you are just starting your research or preparing an application, this ${brief.eventType.toLowerCase()} gives you a transparent view into the ${brief.program} at ${INSTITUTION_NAME}. We will walk through course structure, student support services, key deadlines, and tips for submitting a strong application.`,
      `Discover how the ${brief.program} community collaborates across disciplines. During "${brief.title}", our advisors will share sample term schedules, funding resources, and guidance on balancing coursework with work and life commitments.`,
      `Connect with the people behind the program. Our upcoming session covers faculty mentorship, hands-on projects, and how our holistic admissions committee reviews every applicant individually.`,
    ];

    const selectedChannels = recommendations
      .filter((r) => r.selected)
      .map((r) => r.channelLabel)
      .slice(0, 3);

    return {
      kind: 'landing_page',
      headline: truncateClean(headlines[idx], 80),
      subheadline: truncateClean(subheadlines[idx], 160),
      heroBody: truncateClean(heroBodies[idx], 500),
      eventSummary: `${brief.eventType} · ${fullDate} · Hosted by ${INSTITUTION_NAME}`,
      highlights: [
        `Curriculum walkthrough led by ${brief.program} faculty`,
        `Overview of flexible format, pacing, and support resources`,
        `Holistic admissions timeline, checklist, and tuition planning Q&A`,
        selectedChannels.length > 0
          ? `Dedicated reminders and calendar invite upon RSVP (promoted via ${selectedChannels.join(', ')})`
          : `Instant calendar invite and event access link upon RSVP`,
      ],
      ctaText: ['Reserve My Seat', 'Register for Free', 'Save My Spot'][idx],
      disclaimer: `Attendance is informational and does not constitute an offer of admission. ${INSTITUTION_NAME} reviews all applications holistically. Fictional demo institution (connected.example.edu).`,
      slug,
    };
  }

  async generateRegistrationForm(
    brief: CampaignBrief,
    variant = 0
  ): Promise<RegistrationFormContent> {
    const idx = Math.abs(variant) % 3;
    const titles = [
      `Register for ${brief.title}`,
      `Reserve Your ${brief.program} Seat`,
      `${brief.eventType} Registration Form`,
    ];

    return {
      kind: 'registration_form',
      formTitle: titles[idx],
      description: `Complete the short form below to receive your ${formatEventDateTime(
        brief.dateTime
      )} access link and calendar invite from ${INSTITUTION_NAME}.`,
      submitLabel: ['Complete Registration', 'Reserve My Seat', 'Confirm RSVP'][idx],
      fields: [
        {
          id: 'fld_first_name',
          name: 'firstName',
          label: 'First Name',
          type: 'text',
          required: true,
          purpose: 'identity',
        },
        {
          id: 'fld_last_name',
          name: 'lastName',
          label: 'Last Name',
          type: 'text',
          required: true,
          purpose: 'identity',
        },
        {
          id: 'fld_email',
          name: 'email',
          label: 'Email Address',
          type: 'email',
          required: true,
          purpose: 'contact',
          helperText: 'We will send your event link and reminders here.',
        },
        {
          id: 'fld_term',
          name: 'intendedTerm',
          label: 'Intended Start Term',
          type: 'select',
          required: false,
          purpose: 'program',
          options: ['Spring 2027', 'Summer 2027', 'Fall 2027', 'Just Exploring'],
        },
        {
          id: 'fld_phone',
          name: 'phone',
          label: 'Mobile Phone (Optional)',
          type: 'tel',
          required: false,
          purpose: 'contact',
        },
        {
          id: 'fld_email_consent',
          name: 'emailConsent',
          label: `I consent to receive event reminders and admissions information emails from ${INSTITUTION_NAME}. I can unsubscribe at any time.`,
          type: 'consent',
          required: true,
          purpose: 'email_consent',
          helperText: 'Required for CAN-SPAM and privacy compliance.',
        },
      ],
    };
  }
}

function buildAudience(channel: ChannelId, brief: CampaignBrief, isGrad: boolean): string {
  switch (channel) {
    case 'google_search':
      return `Active searchers for "${brief.program}" and related ${brief.eventType.toLowerCase()} queries`;
    case 'meta':
      return `${brief.audience} + lookalikes of past ${brief.program} attendees`;
    case 'linkedin':
      return isGrad
        ? `Mid-career professionals interested in ${brief.program} (3–10 yrs experience)`
        : `Parents, mentors, and early-career learners matching ${brief.audience}`;
    case 'retargeting':
      return `Website visitors who viewed ${brief.program} pages in the last 30 days without registering`;
    case 'email':
      return `Consented CRM inquiries tagged "${brief.program}" who have not yet RSVPed`;
    case 'organic_social':
      return `Connected University followers, alumni networks, and ${brief.program} faculty pages`;
  }
}

function buildReason(channel: ChannelId, brief: CampaignBrief, isGrad: boolean): string {
  const base = CHANNEL_SPECS[channel].defaultReason;
  if (channel === 'linkedin' && isGrad) {
    return `${base} Strong fit for ${brief.program} prospects evaluating ROI and schedule flexibility.`;
  }
  if (channel === 'email') {
    return `Lowest cost per registration ($${CHANNEL_SPECS.email.costPerRegistration}) for reaching your ${brief.registrationGoal}-registration goal using warm opted-in leads.`;
  }
  return base;
}
