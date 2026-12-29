import type {
  AssetContent,
  AuditEntry,
  Campaign,
  CampaignBrief,
  ChatMessageResponse,
  CheckIssue,
  GeneratorProvider,
  User,
} from '@/types/domain';
import type { StorageInfo } from './store';

export interface ProviderStatus {
  id: GeneratorProvider;
  label: string;
  available: boolean;
  description: string;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly issues?: CheckIssue[];

  constructor(message: string, status: number, code?: string, issues?: CheckIssue[]) {
    super(message);
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiClientError(
      data.error || `Request failed with status ${res.status}`,
      res.status,
      data.code,
      data.issues
    );
  }
  return data as T;
}

export const api = {
  me: () =>
    request<{ user: User | null; demoUsers: User[]; storage: StorageInfo }>('/api/auth/me'),
  login: (userId: string) =>
    request<{ user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  providers: () => request<{ providers: ProviderStatus[] }>('/api/providers'),

  listCampaigns: () => request<{ campaigns: Campaign[] }>('/api/campaigns'),
  getCampaign: (id: string) => request<{ campaign: Campaign }>(`/api/campaigns/${id}`),
  createCampaign: (brief: CampaignBrief, provider: GeneratorProvider = 'template') =>
    request<{ campaign: Campaign }>('/api/campaigns', {
      method: 'POST',
      body: JSON.stringify({ brief, provider }),
    }),
  deleteCampaign: (id: string) =>
    request<{ ok: boolean }>(`/api/campaigns/${id}`, { method: 'DELETE' }),

  regenerateRecommendations: (campaignId: string, provider?: GeneratorProvider) =>
    request<{ campaign: Campaign }>(`/api/campaigns/${campaignId}/recommendations`, {
      method: 'POST',
      body: JSON.stringify({ provider }),
    }),
  updateRecommendation: (
    campaignId: string,
    recId: string,
    patch: { selected?: boolean; budget?: number }
  ) =>
    request<{ campaign: Campaign }>(`/api/campaigns/${campaignId}/recommendations/${recId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  approvePlan: (campaignId: string, provider?: GeneratorProvider) =>
    request<{ campaign: Campaign }>(`/api/campaigns/${campaignId}/approve-plan`, {
      method: 'POST',
      body: JSON.stringify({ provider }),
    }),

  editAsset: (campaignId: string, assetId: string, content: AssetContent) =>
    request<{ campaign: Campaign }>(`/api/campaigns/${campaignId}/assets/${assetId}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    }),
  approveAsset: (campaignId: string, assetId: string) =>
    request<{ campaign: Campaign }>(`/api/campaigns/${campaignId}/assets/${assetId}/approve`, {
      method: 'POST',
    }),
  regenerateAsset: (campaignId: string, assetId: string, provider?: GeneratorProvider) =>
    request<{ campaign: Campaign }>(`/api/campaigns/${campaignId}/assets/${assetId}/regenerate`, {
      method: 'POST',
      body: JSON.stringify({ provider }),
    }),

  launchCampaign: (campaignId: string, confirmed: boolean) =>
    request<{ campaign: Campaign }>(`/api/campaigns/${campaignId}/launch`, {
      method: 'POST',
      body: JSON.stringify({ confirmed }),
    }),

  listAudit: (campaignId?: string) =>
    request<{ logs: AuditEntry[] }>(
      campaignId ? `/api/audit?campaignId=${encodeURIComponent(campaignId)}` : '/api/audit'
    ),

  sendChat: (
    message: string,
    activeCampaignId?: string,
    provider: GeneratorProvider = 'template'
  ) =>
    request<ChatMessageResponse>('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ message, activeCampaignId, provider }),
    }),
};
