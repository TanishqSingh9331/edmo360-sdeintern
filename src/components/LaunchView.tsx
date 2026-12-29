'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Lock,
  Rocket,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Campaign } from '@/types/domain';
import { formatCurrency, formatTimestamp } from '@/lib/format';
import { runAssetChecks } from '@/lib/checks';
import { HoldToConfirmButton } from './MotionPrimitives';

interface LaunchViewProps {
  campaign: Campaign;
  onLaunch: (confirmed: boolean) => Promise<void>;
  onJumpToDrafts: () => void;
}

export function LaunchView({ campaign, onLaunch, onJumpToDrafts }: LaunchViewProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const assetChecks = campaign.assets.map((asset) => ({
    asset,
    issues: runAssetChecks(asset),
    approved: asset.status === 'APPROVED',
  }));

  const unapprovedCount = assetChecks.filter((x) => !x.approved).length;
  const issueCount = assetChecks.reduce((s, x) => s + x.issues.length, 0);
  const isReady =
    campaign.status === 'PLAN_APPROVED' &&
    campaign.assets.length > 0 &&
    unapprovedCount === 0 &&
    issueCount === 0;

  async function handleConfirmLaunch() {
    setError(null);
    setLaunching(true);
    try {
      await onLaunch(true);
      setConfirmOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Launch failed.');
    } finally {
      setLaunching(false);
    }
  }

  // Simulated Live View
  if (campaign.status === 'LAUNCHED' && campaign.launch) {
    const { launch } = campaign;
    return (
      <div className="space-y-5">
        <div className="rounded-2xl bg-emerald-700 text-white p-6 lg:p-7 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium mb-3">
                <span className="h-2 w-2 rounded-full bg-emerald-200 animate-pulse" />
                SIMULATED LAUNCH COMPLETE
              </div>
              <h2 className="text-2xl font-semibold tracking-tight">
                {campaign.brief.title} is Live
              </h2>
              <p className="text-sm text-emerald-50/90 mt-1">
                Launched by <span className="font-medium">{launch.launchedBy}</span> on{' '}
                {formatTimestamp(launch.launchedAt)}.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 shrink-0">
              <div className="rounded-xl bg-white/15 backdrop-blur px-4 py-3 text-center">
                <p className="text-[11px] uppercase tracking-wide text-emerald-100">Total Budget</p>
                <p className="text-xl font-semibold mt-0.5">{formatCurrency(launch.totalBudget)}</p>
              </div>
              <div className="rounded-xl bg-white/15 backdrop-blur px-4 py-3 text-center">
                <p className="text-[11px] uppercase tracking-wide text-emerald-100">Est. Regs</p>
                <p className="text-xl font-semibold mt-0.5">
                  {launch.totalEstimatedRegistrations}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">What Went Live</h3>
              <p className="text-xs text-slate-500">
                Simulated endpoints for Connected University ({launch.items.length} assets).
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              All Checks Passed
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left">Live ID</th>
                  <th className="px-5 py-3 text-left">Asset / Channel</th>
                  <th className="px-5 py-3 text-left">Status</th>
                  <th className="px-5 py-3 text-right">Budget</th>
                  <th className="px-5 py-3 text-right">Est. Regs</th>
                  <th className="px-5 py-3 text-left">Simulated Destination</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {launch.items.map((item) => (
                  <tr key={item.liveId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                      {item.liveId}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-900">{item.label}</td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        {item.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right text-slate-700">
                      {item.budget > 0 ? formatCurrency(item.budget) : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right text-slate-700">
                      {item.estimatedRegistrations > 0 ? item.estimatedRegistrations : '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1 text-xs font-mono text-brand-600">
                        {item.url}
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Pre-launch Gate Checklist
  const selectedRecs = campaign.recommendations.filter((r) => r.selected);
  const totalBudget = selectedRecs.reduce((s, r) => s + r.budget, 0);
  const totalEst = selectedRecs.reduce((s, r) => s + r.estimatedRegistrations, 0);

  return (
    <div className="space-y-5">
      <div className="card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Launch Readiness Gate</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Every ad copy, landing page, and registration form must pass compliance checks and be
              approved before launch is unlocked (enforced on the server).
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shrink-0 ${
              isReady
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
            }`}
          >
            {isReady ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            {isReady ? 'Ready to Launch' : `${unapprovedCount} Pending Approval`}
          </span>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="mt-5 divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
          {assetChecks.map(({ asset, issues, approved }) => (
            <div
              key={asset.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 bg-white"
            >
              <div className="flex items-center gap-3">
                {approved && issues.length === 0 ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : issues.length > 0 ? (
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                ) : (
                  <Lock className="h-4 w-4 text-amber-500 shrink-0" />
                )}
                <div>
                  <p className="text-sm font-medium text-slate-900">{asset.title}</p>
                  {issues.length > 0 ? (
                    <p className="text-xs text-rose-600">{issues[0].message}</p>
                  ) : approved ? (
                    <p className="text-xs text-emerald-700">
                      Approved by {asset.approvedBy}
                    </p>
                  ) : (
                    <p className="text-xs text-amber-700">
                      Compliant — awaiting explicit human approval
                    </p>
                  )}
                </div>
              </div>
              <span
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full self-start sm:self-center ${
                  approved && issues.length === 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : issues.length > 0
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                {approved && issues.length === 0
                  ? 'APPROVED'
                  : issues.length > 0
                  ? `${issues.length} ISSUE${issues.length > 1 ? 'S' : ''}`
                  : 'DRAFT'}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
          {!isReady ? (
            <button type="button" onClick={onJumpToDrafts} className="btn-secondary">
              Review &amp; Approve Remaining Drafts
            </button>
          ) : (
            <p className="text-xs text-slate-600">
              Launch will activate <strong className="text-slate-900">{selectedRecs.length} channels</strong>,{' '}
              1 landing page, and 1 registration form ({formatCurrency(totalBudget)} budget, est.{' '}
              {totalEst} registrations).
            </p>
          )}
          <button
            type="button"
            disabled={!isReady}
            onClick={() => setConfirmOpen(true)}
            className="btn-emerald px-5 py-2.5"
          >
            <Rocket className="h-4 w-4" />
            Launch Campaigns
          </button>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-fade-in">
          <div className="w-full max-w-md card p-6 shadow-xl animate-scale-in">
            <div className="flex items-start justify-between">
              <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Rocket className="h-5 w-5" />
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <h3 className="mt-4 text-lg font-semibold text-slate-900">
              Confirm Simulated Campaign Launch
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              You are about to launch <strong>{campaign.brief.title}</strong> with{' '}
              <strong>{selectedRecs.length} channels</strong>, 1 landing page, and 1 registration
              form. Total budget: <strong>{formatCurrency(totalBudget)}</strong> (est.{' '}
              <strong>{totalEst} registrations</strong>). This action is logged in the audit trail.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={launching}
                onClick={() => setConfirmOpen(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <HoldToConfirmButton
                disabled={launching}
                onConfirm={handleConfirmLaunch}
                label="Hold to Confirm & Go Live"
                holdingLabel="Keep holding to launch…"
                className="btn-emerald px-5 py-2"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
