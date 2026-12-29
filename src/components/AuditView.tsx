'use client';

import { useState } from 'react';
import { History, RefreshCw, Search } from 'lucide-react';
import type { AuditAction, AuditEntry } from '@/types/domain';
import { formatTimestamp } from '@/lib/format';

interface AuditViewProps {
  logs: AuditEntry[];
  activeCampaignId?: string;
  activeCampaignTitle?: string;
  onRefresh: () => Promise<void>;
}

const ACTION_BADGE: Record<AuditAction, string> = {
  BRIEF_CREATED: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  RECOMMENDATIONS_GENERATED: 'bg-sky-50 text-sky-700 ring-sky-200',
  RECOMMENDATION_UPDATED: 'bg-slate-100 text-slate-700 ring-slate-200',
  PLAN_APPROVED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  DRAFTS_GENERATED: 'bg-sky-50 text-sky-700 ring-sky-200',
  ASSET_EDITED: 'bg-amber-50 text-amber-700 ring-amber-200',
  ASSET_REGENERATED: 'bg-purple-50 text-purple-700 ring-purple-200',
  ASSET_APPROVED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  ASSET_APPROVAL_BLOCKED: 'bg-rose-50 text-rose-700 ring-rose-200',
  CAMPAIGN_LAUNCHED: 'bg-emerald-100 text-emerald-800 ring-emerald-300',
  CAMPAIGN_DELETED: 'bg-rose-50 text-rose-700 ring-rose-200',
};

export function AuditView({
  logs,
  activeCampaignId,
  activeCampaignTitle,
  onRefresh,
}: AuditViewProps) {
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [onlyActiveCampaign, setOnlyActiveCampaign] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const hasFilters = Boolean(query.trim() || actionFilter !== 'ALL' || onlyActiveCampaign);

  const filtered = logs.filter((entry) => {
    if (onlyActiveCampaign && activeCampaignId && entry.campaignId !== activeCampaignId) {
      return false;
    }
    if (actionFilter !== 'ALL' && entry.action !== actionFilter) return false;
    if (!query.trim()) return true;
    const hay =
      `${entry.userName} ${entry.userEmail} ${entry.action} ${entry.campaignTitle} ${entry.summary}`.toLowerCase();
    return hay.includes(query.toLowerCase());
  });

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="card overflow-hidden">
      <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600">
            <History className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Governance Audit Log</h2>
            <p className="text-xs text-slate-500">
              {logs.length} recorded event{logs.length === 1 ? '' : 's'} — every approval, edit,
              blocked attempt, and launch.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search user, action…"
              className="input-field pl-8 py-1.5 w-44 focus:w-64 transition-all duration-300 text-xs"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            className="input-field py-1.5 w-auto text-xs"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
          >
            <option value="ALL">All Actions</option>
            <option value="PLAN_APPROVED">Plan Approved</option>
            <option value="ASSET_EDITED">Asset Edited</option>
            <option value="ASSET_REGENERATED">Asset Regenerated</option>
            <option value="ASSET_APPROVED">Asset Approved</option>
            <option value="ASSET_APPROVAL_BLOCKED">Approval Blocked</option>
            <option value="CAMPAIGN_LAUNCHED">Campaign Launched</option>
            <option value="BRIEF_CREATED">Brief Created</option>
          </select>
          {activeCampaignId && (
            <button
              type="button"
              onClick={() => setOnlyActiveCampaign((v) => !v)}
              title={activeCampaignTitle ? `Filter to ${activeCampaignTitle}` : 'Filter to active campaign'}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                onlyActiveCampaign
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200 dark:border-indigo-400'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              This campaign
            </button>
          )}
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setActionFilter('ALL');
                setOnlyActiveCampaign(false);
              }}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline px-1.5"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            disabled={refreshing}
            onClick={handleRefresh}
            className="btn-secondary py-1.5 px-3 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3 text-left">Time</th>
              <th className="px-5 py-3 text-left">User</th>
              <th className="px-5 py-3 text-left">Action</th>
              <th className="px-5 py-3 text-left">Campaign</th>
              <th className="px-5 py-3 text-left">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                  No audit events match your current filter.
                </td>
              </tr>
            ) : (
              filtered.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/70 align-top">
                  <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap font-mono">
                    {formatTimestamp(entry.timestamp)}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="text-xs font-semibold text-slate-900">{entry.userName}</div>
                    <div className="text-[11px] text-slate-500 font-mono">{entry.userEmail}</div>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ${
                        ACTION_BADGE[entry.action] ?? 'bg-slate-100 text-slate-700 ring-slate-200'
                      }`}
                    >
                      {entry.action}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-xs font-medium text-slate-800 whitespace-nowrap">
                    {entry.campaignTitle}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600 max-w-md">
                    {entry.summary}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
