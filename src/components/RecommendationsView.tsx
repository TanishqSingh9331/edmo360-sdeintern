'use client';

import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  DollarSign,
  RefreshCw,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { Campaign, CampaignRecommendation } from '@/types/domain';
import { CHANNEL_SPECS } from '@/lib/constants';
import { computeEstimatedRegistrations, formatCurrency } from '@/lib/format';
import { AnimatedNumber } from './AnimatedNumber';

interface RecommendationsViewProps {
  campaign: Campaign;
  onUpdateRec: (recId: string, patch: { selected?: boolean; budget?: number }) => Promise<void>;
  onRegenerate: () => Promise<void>;
  onApprovePlan: () => Promise<void>;
}

export function RecommendationsView({
  campaign,
  onUpdateRec,
  onRegenerate,
  onApprovePlan,
}: RecommendationsViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [budgetDrafts, setBudgetDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const isLaunched = campaign.status === 'LAUNCHED';
  const selectedRecs = campaign.recommendations.filter((r) => r.selected);

  const selectedPaidBudget = selectedRecs
    .filter((r) => r.isPaid)
    .reduce((sum, r) => sum + r.budget, 0);
  const selectedTotalBudget = selectedRecs.reduce((sum, r) => sum + r.budget, 0);
  const selectedEstRegs = selectedRecs.reduce((sum, r) => sum + r.estimatedRegistrations, 0);

  const goal = campaign.brief.registrationGoal;
  const goalPct = goal > 0 ? Math.min(100, Math.round((selectedEstRegs / goal) * 100)) : 0;
  const goalDiff = selectedEstRegs - goal;
  const overPaidCap = selectedPaidBudget > campaign.brief.paidBudget;

  async function toggleSelect(rec: CampaignRecommendation) {
    if (isLaunched) return;
    setError(null);
    setBusyId(rec.id);
    try {
      await onUpdateRec(rec.id, { selected: !rec.selected });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update channel.');
    } finally {
      setBusyId(null);
    }
  }

  async function commitBudget(rec: CampaignRecommendation) {
    if (isLaunched) return;
    const raw = budgetDrafts[rec.id];
    if (raw === undefined) return;
    const numeric = Math.max(0, Math.round(Number(raw) || 0));
    if (numeric === rec.budget) return;

    setError(null);
    setBusyId(rec.id);
    try {
      await onUpdateRec(rec.id, { budget: numeric });
      setBudgetDrafts((prev) => {
        const next = { ...prev };
        delete next[rec.id];
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save budget.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleApprove() {
    setError(null);
    setApproving(true);
    try {
      // Flush any edited budget fields before approving so edits are never raced/lost
      for (const rec of campaign.recommendations) {
        const raw = budgetDrafts[rec.id];
        if (raw !== undefined) {
          const numeric = Math.max(0, Math.round(Number(raw) || 0));
          if (numeric !== rec.budget) {
            await onUpdateRec(rec.id, { budget: numeric });
          }
        }
      }
      setBudgetDrafts({});
      await onApprovePlan();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not approve plan.');
    } finally {
      setApproving(false);
    }
  }

  async function handleRegenerate() {
    setError(null);
    setRegenerating(true);
    try {
      await onRegenerate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not regenerate recommendations.');
    } finally {
      setRegenerating(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Goal & Budget Summary Strip */}
      <div className="card p-5 lg:p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Target className="h-3.5 w-3.5 text-brand-500" />
              Projected vs Registration Goal
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <AnimatedNumber
                value={selectedEstRegs}
                className="text-2xl font-semibold text-slate-900 tabular-nums"
              />
              <span className="text-sm text-slate-500">/ {goal} goal</span>
              <span
                className={`ml-auto inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors duration-300 ${
                  goalDiff >= 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                {goalDiff >= 0 ? `+${goalDiff} surplus` : `${goalDiff} short`}
              </span>
            </div>
            <div className="mt-2.5 h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 progress-shimmer ${
                  goalDiff >= 0 ? 'bg-emerald-500' : 'bg-brand-500'
                }`}
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>

          <div className="md:border-l md:border-slate-100 md:pl-5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <DollarSign className="h-3.5 w-3.5 text-slate-400" />
              Selected Paid Budget
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <AnimatedNumber
                value={selectedPaidBudget}
                formatter={formatCurrency}
                className={`text-2xl font-semibold tabular-nums ${
                  overPaidCap ? 'text-amber-700' : 'text-slate-900'
                }`}
              />
              <span className="text-sm text-slate-500">
                / {formatCurrency(campaign.brief.paidBudget)} cap
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Total selected (incl. email/organic ops):{' '}
              <span className="font-medium text-slate-700">
                {formatCurrency(selectedTotalBudget)}
              </span>
            </p>
          </div>

          <div className="md:border-l md:border-slate-100 md:pl-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Selected Channels</div>
                <div className="text-2xl font-semibold text-slate-900 mt-0.5">
                  {selectedRecs.length}{' '}
                  <span className="text-sm font-normal text-slate-500">
                    of {campaign.recommendations.length}
                  </span>
                </div>
              </div>
              {!isLaunched && (
                <button
                  type="button"
                  disabled={regenerating}
                  onClick={handleRegenerate}
                  className="btn-secondary text-xs py-1.5 px-3"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`} />
                  Reset Plan
                </button>
              )}
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
              Blended CPR:{' '}
              <span className="font-medium text-slate-700">
                {selectedEstRegs > 0
                  ? formatCurrency(Math.round(selectedTotalBudget / selectedEstRegs))
                  : '—'}
              </span>
            </div>
          </div>
        </div>

        {overPaidCap && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Selected paid channel budgets exceed the brief&apos;s{' '}
            {formatCurrency(campaign.brief.paidBudget)} paid budget cap by{' '}
            {formatCurrency(selectedPaidBudget - campaign.brief.paidBudget)}. You can still adjust
            budgets before approval.
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Channel Recommendation Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {campaign.recommendations.map((rec, idx) => {
          const spec = CHANNEL_SPECS[rec.channel];
          const draftValue = budgetDrafts[rec.id];
          const liveBudget = draftValue !== undefined ? Math.max(0, Number(draftValue) || 0) : rec.budget;
          const liveEst = computeEstimatedRegistrations(liveBudget, rec.costPerRegistration);
          const isBusy = busyId === rec.id;

          return (
            <div
              key={rec.id}
              style={{ animationDelay: `${idx * 45}ms` }}
              className={`card-interactive p-5 animate-fade-in-up ${
                rec.selected
                  ? 'border-brand-400 ring-1 ring-brand-500/20 bg-white'
                  : 'border-slate-200 bg-white/75 opacity-85 hover:opacity-100'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    disabled={isLaunched || isBusy}
                    aria-label={`Select ${rec.channelLabel}`}
                    onClick={() => toggleSelect(rec)}
                    className={`mt-0.5 h-5 w-5 rounded-md border flex items-center justify-center transition shrink-0 ${
                      rec.selected
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-300 bg-white hover:border-brand-400'
                    }`}
                  >
                    {rec.selected && <Check className="h-3.5 w-3.5" />}
                  </button>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: spec.accentColor }}
                      />
                      <h3 className="text-sm font-semibold text-slate-900">
                        {rec.channelLabel}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          rec.isPaid
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {rec.isPaid ? 'Paid' : 'Owned / Ops'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600">
                      <span className="font-semibold text-slate-700">Audience:</span> {rec.audience}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                      <span className="font-semibold text-slate-600">Why this channel:</span>{' '}
                      {rec.reason}
                    </p>
                  </div>
                </div>
              </div>

              {/* Editable Budget & CPR Formula */}
              <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-end justify-between gap-3">
                <div className="w-36">
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Channel Budget ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    disabled={isLaunched || isBusy}
                    className="input-field py-1.5 text-sm font-medium"
                    value={draftValue ?? String(rec.budget)}
                    onChange={(e) =>
                      setBudgetDrafts((prev) => ({ ...prev, [rec.id]: e.target.value }))
                    }
                    onBlur={() => commitBudget(rec)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                  />
                </div>

                <div className="text-right">
                  <p className="text-[11px] text-slate-500 font-mono">
                    {formatCurrency(liveBudget)} ÷ ${rec.costPerRegistration}/reg
                  </p>
                  <p className="text-base font-semibold text-slate-900 mt-0.5">
                    {liveEst}{' '}
                    <span className="text-xs font-normal text-slate-500">est. registrations</span>
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Action Footer */}
      {!isLaunched && (
        <div className="card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/70">
          <div className="text-xs text-slate-600">
            {campaign.status === 'PLAN_APPROVED' ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                <CheckCircle2 className="h-4 w-4" />
                Plan approved! Re-approving will regenerate fresh drafts for the selected channels.
              </span>
            ) : (
              <span>
                Approving this plan locks in{' '}
                <strong className="text-slate-900">{selectedRecs.length} channel(s)</strong> and
                generates ad copy, 1 landing page, and 1 registration form.
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={selectedRecs.length === 0 || approving}
            onClick={handleApprove}
            className="btn-primary px-5 py-2.5 shrink-0"
          >
            <CheckCircle2 className="h-4 w-4" />
            {approving
              ? 'Generating Drafts…'
              : campaign.status === 'PLAN_APPROVED'
              ? 'Re-approve Plan & Regenerate Drafts'
              : 'Approve Plan & Generate Drafts'}
          </button>
        </div>
      )}
    </div>
  );
}
