import fs from 'fs';
import path from 'path';
import type { AuditEntry, Campaign, DatabaseState } from '@/types/domain';
import { buildSeedState } from './seed';

export interface StorageInfo {
  mode: 'file' | 'upstash-redis' | 'serverless-tmp';
  durable: boolean;
  location: string;
}

export interface CampaignStore {
  getInfo(): StorageInfo;
  readState(): Promise<DatabaseState>;
  writeState(state: DatabaseState): Promise<void>;
  listCampaigns(): Promise<Campaign[]>;
  getCampaign(id: string): Promise<Campaign | undefined>;
  saveCampaign(campaign: Campaign): Promise<void>;
  deleteCampaign(id: string): Promise<boolean>;
  appendAudit(entry: AuditEntry): Promise<void>;
  listAuditLogs(campaignId?: string): Promise<AuditEntry[]>;
}

/**
 * Atomic JSON file-backed store.
 * Persists across page reloads and server restarts in local dev and tests.
 * On Vercel without Redis env vars, falls back cleanly to /tmp/edmo360-store.json.
 */
export class FileCampaignStore implements CampaignStore {
  private readonly filePath: string;
  private readonly isServerlessTmp: boolean;
  private writeChain: Promise<void> = Promise.resolve();

  constructor(customPath?: string) {
    if (customPath) {
      this.filePath = customPath;
      this.isServerlessTmp = false;
    } else if (process.env.STORE_PATH) {
      this.filePath = path.resolve(process.env.STORE_PATH);
      this.isServerlessTmp = false;
    } else if (process.env.VERCEL === '1' || process.env.VERCEL) {
      this.filePath = '/tmp/edmo360-store.json';
      this.isServerlessTmp = true;
    } else {
      this.filePath = path.join(process.cwd(), 'data', 'store.json');
      this.isServerlessTmp = false;
    }
  }

  getInfo(): StorageInfo {
    return {
      mode: this.isServerlessTmp ? 'serverless-tmp' : 'file',
      durable: !this.isServerlessTmp,
      location: this.isServerlessTmp ? '/tmp/edmo360-store.json (ephemeral per warm instance)' : this.filePath,
    };
  }

  private ensureInitializedSync(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) {
      const seed = buildSeedState();
      fs.writeFileSync(this.filePath, JSON.stringify(seed, null, 2), 'utf-8');
    }
  }

  async readState(): Promise<DatabaseState> {
    this.ensureInitializedSync();
    try {
      const raw = await fs.promises.readFile(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (!Array.isArray(parsed.campaigns) || !Array.isArray(parsed.auditLogs)) {
        throw new Error('Malformed store shape');
      }
      return parsed;
    } catch {
      const seed = buildSeedState();
      await this.writeState(seed);
      return seed;
    }
  }

  async writeState(state: DatabaseState): Promise<void> {
    this.writeChain = this.writeChain.then(async () => {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
      await fs.promises.writeFile(tmpPath, JSON.stringify(state, null, 2), 'utf-8');
      await fs.promises.rename(tmpPath, this.filePath);
    });
    await this.writeChain;
  }

  async listCampaigns(): Promise<Campaign[]> {
    const state = await this.readState();
    return [...state.campaigns].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getCampaign(id: string): Promise<Campaign | undefined> {
    const state = await this.readState();
    return state.campaigns.find((c) => c.id === id);
  }

  async saveCampaign(campaign: Campaign): Promise<void> {
    const state = await this.readState();
    const idx = state.campaigns.findIndex((c) => c.id === campaign.id);
    if (idx === -1) {
      state.campaigns.unshift(campaign);
    } else {
      state.campaigns[idx] = campaign;
    }
    await this.writeState(state);
  }

  async deleteCampaign(id: string): Promise<boolean> {
    const state = await this.readState();
    const before = state.campaigns.length;
    state.campaigns = state.campaigns.filter((c) => c.id !== id);
    if (state.campaigns.length === before) return false;
    await this.writeState(state);
    return true;
  }

  async appendAudit(entry: AuditEntry): Promise<void> {
    const state = await this.readState();
    state.auditLogs.unshift(entry);
    // Cap history at 500 entries to keep JSON store tidy
    if (state.auditLogs.length > 500) {
      state.auditLogs = state.auditLogs.slice(0, 500);
    }
    await this.writeState(state);
  }

  async listAuditLogs(campaignId?: string): Promise<AuditEntry[]> {
    const state = await this.readState();
    const logs = campaignId
      ? state.auditLogs.filter((l) => l.campaignId === campaignId)
      : state.auditLogs;
    return [...logs].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }
}

/**
 * Upstash Redis REST store for durable persistence across Vercel serverless cold starts.
 * Zero native dependencies — activated automatically when UPSTASH_REDIS_REST_URL and
 * UPSTASH_REDIS_REST_TOKEN are configured.
 */
class UpstashRedisStore implements CampaignStore {
  private readonly url: string;
  private readonly token: string;
  private readonly key = 'edmo360:state:v1';

  constructor(url: string, token: string) {
    this.url = url.replace(/\/$/, '');
    this.token = token;
  }

  getInfo(): StorageInfo {
    return {
      mode: 'upstash-redis',
      durable: true,
      location: 'Upstash Redis REST KV',
    };
  }

  private async command(args: unknown[]): Promise<unknown> {
    const res = await fetch(`${this.url}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`Upstash Redis error: ${res.status}`);
    }
    const json = (await res.json()) as { result: unknown };
    return json.result;
  }

  async readState(): Promise<DatabaseState> {
    const raw = (await this.command(['GET', this.key])) as string | null;
    if (!raw) {
      const seed = buildSeedState();
      await this.writeState(seed);
      return seed;
    }
    return JSON.parse(raw) as DatabaseState;
  }

  async writeState(state: DatabaseState): Promise<void> {
    await this.command(['SET', this.key, JSON.stringify(state)]);
  }

  async listCampaigns(): Promise<Campaign[]> {
    const state = await this.readState();
    return [...state.campaigns].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getCampaign(id: string): Promise<Campaign | undefined> {
    const state = await this.readState();
    return state.campaigns.find((c) => c.id === id);
  }

  async saveCampaign(campaign: Campaign): Promise<void> {
    const state = await this.readState();
    const idx = state.campaigns.findIndex((c) => c.id === campaign.id);
    if (idx === -1) state.campaigns.unshift(campaign);
    else state.campaigns[idx] = campaign;
    await this.writeState(state);
  }

  async deleteCampaign(id: string): Promise<boolean> {
    const state = await this.readState();
    const before = state.campaigns.length;
    state.campaigns = state.campaigns.filter((c) => c.id !== id);
    if (state.campaigns.length === before) return false;
    await this.writeState(state);
    return true;
  }

  async appendAudit(entry: AuditEntry): Promise<void> {
    const state = await this.readState();
    state.auditLogs.unshift(entry);
    if (state.auditLogs.length > 500) {
      state.auditLogs = state.auditLogs.slice(0, 500);
    }
    await this.writeState(state);
  }

  async listAuditLogs(campaignId?: string): Promise<AuditEntry[]> {
    const state = await this.readState();
    const logs = campaignId
      ? state.auditLogs.filter((l) => l.campaignId === campaignId)
      : state.auditLogs;
    return [...logs].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }
}

let cachedStore: CampaignStore | null = null;

export function getStore(): CampaignStore {
  if (cachedStore) return cachedStore;

  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (upstashUrl && upstashToken) {
    cachedStore = new UpstashRedisStore(upstashUrl, upstashToken);
  } else {
    cachedStore = new FileCampaignStore();
  }
  return cachedStore;
}

export function resetStoreCacheForTests(store?: CampaignStore): void {
  cachedStore = store ?? null;
}
