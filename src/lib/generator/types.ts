import type {
  AdCopyContent,
  CampaignBrief,
  CampaignRecommendation,
  GeneratorProvider,
  LandingPageContent,
  RegistrationFormContent,
} from '@/types/domain';

export interface ContentGenerator {
  readonly name: GeneratorProvider;
  readonly label: string;
  readonly isAvailable: boolean;

  generateRecommendations(brief: CampaignBrief): Promise<CampaignRecommendation[]>;

  generateChannelCopy(
    brief: CampaignBrief,
    recommendation: CampaignRecommendation,
    variant?: number
  ): Promise<AdCopyContent>;

  generateLandingPage(
    brief: CampaignBrief,
    recommendations: CampaignRecommendation[],
    variant?: number
  ): Promise<LandingPageContent>;

  generateRegistrationForm(
    brief: CampaignBrief,
    variant?: number
  ): Promise<RegistrationFormContent>;
}
