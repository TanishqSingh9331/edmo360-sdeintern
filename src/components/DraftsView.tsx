'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  FileText,
  Globe,
  Megaphone,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  AssetContent,
  Campaign,
  CampaignAsset,
  GeneratorProvider,
  RegistrationFormField,
} from '@/types/domain';
import { CHANNEL_SPECS, LANDING_PAGE_LIMITS } from '@/lib/constants';
import { hasEmailConsentField, runAssetChecks } from '@/lib/checks';
import { truncateClean } from '@/lib/format';

interface DraftsViewProps {
  campaign: Campaign;
  provider: GeneratorProvider;
  onEditAsset: (assetId: string, content: AssetContent) => Promise<void>;
  onApproveAsset: (assetId: string) => Promise<void>;
  onRegenerateAsset: (assetId: string, provider: GeneratorProvider) => Promise<void>;
  onGoToLaunch: () => void;
}

function CharCounter({ count, max }: { count: number; max: number }) {
  const over = count > max;
  return (
    <span
      className={`text-[11px] font-mono font-medium ${
        over ? 'text-rose-600 font-semibold' : count > max * 0.85 ? 'text-amber-600' : 'text-slate-400'
      }`}
    >
      {count}/{max}
    </span>
  );
}

export function DraftsView({
  campaign,
  provider,
  onEditAsset,
  onApproveAsset,
  onRegenerateAsset,
  onGoToLaunch,
}: DraftsViewProps) {
  const [selectedId, setSelectedId] = useState<string>(campaign.assets[0]?.id ?? '');
  const [draftContent, setDraftContent] = useState<AssetContent | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [flashMode, setFlashMode] = useState<'none' | 'emerald' | 'indigo'>('none');
  const [shakeKey, setShakeKey] = useState(0);

  const selectedAsset = useMemo(
    () => campaign.assets.find((a) => a.id === selectedId) ?? campaign.assets[0],
    [campaign.assets, selectedId]
  );

  // Only reset feedback when switching to a DIFFERENT asset
  useEffect(() => {
    setFeedback(null);
    setFlashMode('none');
  }, [selectedAsset?.id]);

  // Sync editor content whenever the selected asset changes or updates from the server
  useEffect(() => {
    if (selectedAsset) {
      setSelectedId(selectedAsset.id);
      setDraftContent(structuredClone(selectedAsset.content));
      setDirty(false);
    }
  }, [selectedAsset?.id, selectedAsset?.updatedAt]);

  function triggerFlash(mode: 'emerald' | 'indigo') {
    setFlashMode('none');
    requestAnimationFrame(() => setFlashMode(mode));
    window.setTimeout(() => setFlashMode('none'), 900);
  }

  const isLaunched = campaign.status === 'LAUNCHED';
  const liveIssues = useMemo(
    () => (draftContent ? runAssetChecks({ content: draftContent }) : []),
    [draftContent]
  );

  const approvedCount = campaign.assets.filter((a) => a.status === 'APPROVED').length;
  const totalCount = campaign.assets.length;
  const allApproved = totalCount > 0 && approvedCount === totalCount;

  function updateDraft(next: AssetContent) {
    setDraftContent(next);
    setDirty(true);
    setFeedback(null);
  }

  async function handleSave() {
    if (!selectedAsset || !draftContent) return;
    setSaving(true);
    setFeedback(null);
    try {
      await onEditAsset(selectedAsset.id, draftContent);
      setDirty(false);
      triggerFlash('indigo');
      setFeedback({
        type: 'ok',
        text: 'Changes saved to backend. Prior approval (if any) was reset to Draft until re-approved.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save changes.',
      });
      setShakeKey((k) => k + 1);
    } finally {
      setSaving(false);
    }
  }

  async function handleApprove() {
    if (!selectedAsset) return;
    if (dirty && draftContent) {
      setSaving(true);
      try {
        await onEditAsset(selectedAsset.id, draftContent);
        setDirty(false);
      } catch (err) {
        setFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Failed to save edits before approval.',
        });
        setShakeKey((k) => k + 1);
        setSaving(false);
        return;
      } finally {
        setSaving(false);
      }
    }

    setApproving(true);
    setFeedback(null);
    try {
      await onApproveAsset(selectedAsset.id);
      triggerFlash('emerald');
      setFeedback({
        type: 'ok',
        text: `"${selectedAsset.title}" passed all server compliance checks and is now APPROVED.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Approval blocked by compliance checks.',
      });
      setShakeKey((k) => k + 1);
    } finally {
      setApproving(false);
    }
  }

  async function handleRegenerate() {
    if (!selectedAsset) return;
    setRegenerating(true);
    setFeedback(null);
    try {
      await onRegenerateAsset(selectedAsset.id, provider);
      triggerFlash('indigo');
      setFeedback({
        type: 'ok',
        text: `Regenerated "${selectedAsset.title}" (v${selectedAsset.variant + 2}) via ${provider}. Review and approve when ready.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to regenerate asset.',
      });
      setShakeKey((k) => k + 1);
    } finally {
      setRegenerating(false);
    }
  }

  function addEmailConsentField() {
    if (!draftContent || draftContent.kind !== 'registration_form') return;
    const nextField: RegistrationFormField = {
      id: `fld_email_consent_${Date.now().toString(36)}`,
      name: 'emailConsent',
      label:
        'I consent to receive event reminders and admissions information emails from Connected University. I can unsubscribe at any time.',
      type: 'consent',
      required: true,
      purpose: 'email_consent',
      helperText: 'Required for CAN-SPAM and privacy compliance.',
    };
    updateDraft({
      ...draftContent,
      fields: [...draftContent.fields, nextField],
    });
  }

  function removeFormField(fieldId: string) {
    if (!draftContent || draftContent.kind !== 'registration_form') return;
    updateDraft({
      ...draftContent,
      fields: draftContent.fields.filter((f) => f.id !== fieldId),
    });
  }

  function iconForAsset(asset: CampaignAsset) {
    if (asset.type === 'landing_page') return Globe;
    if (asset.type === 'registration_form') return FileCheck2;
    return Megaphone;
  }

  return (
    <div className="space-y-4">
      {/* Progress Banner */}
      <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`h-9 w-9 rounded-xl flex items-center justify-center ${
              allApproved ? 'bg-emerald-50 text-emerald-600' : 'bg-brand-50 text-brand-600'
            }`}
          >
            {allApproved ? <ShieldCheck className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {approvedCount} of {totalCount} Assets Approved
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {allApproved
                ? 'All assets passed Step 4 compliance checks. Launch is now unlocked.'
                : 'Edit, regenerate, and approve every channel copy, landing page, and registration form.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onGoToLaunch}
          className={allApproved ? 'btn-emerald text-xs' : 'btn-secondary text-xs'}
        >
          {allApproved ? 'Proceed to Launch →' : 'View Launch Gate'}
        </button>
      </div>

      {/* Main Split Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Asset List */}
        <div className="lg:col-span-4 space-y-2">
          {campaign.assets.map((asset, idx) => {
            const Icon = iconForAsset(asset);
            const issues = runAssetChecks(asset);
            const isSelected = selectedAsset?.id === asset.id;

            return (
              <button
                key={asset.id}
                type="button"
                style={{ animationDelay: `${idx * 45}ms` }}
                onClick={() => setSelectedId(asset.id)}
                className={`w-full text-left card-interactive p-3.5 animate-fade-in-up ${
                  isSelected
                    ? 'border-indigo-500 ring-2 ring-indigo-500/25 bg-indigo-50/40 dark:bg-indigo-950/60 dark:border-indigo-400 shadow-sm'
                    : 'hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-200 ${
                        isSelected
                          ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {asset.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 capitalize">
                        {asset.type.replace('_', ' ')} · v{asset.variant + 1} ({asset.provider})
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-all ${
                      issues.length > 0
                        ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 animate-pulse'
                        : asset.status === 'APPROVED'
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                    }`}
                  >
                    {issues.length > 0
                      ? `BLOCKED (${issues.length})`
                      : asset.status}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Asset Editor & Live Compliance Inspector */}
        {selectedAsset && draftContent && (
          <div
            key={selectedAsset.id}
            className={`lg:col-span-8 card overflow-hidden animate-fade-in-up ${
              flashMode === 'emerald'
                ? 'animate-flash-emerald border-emerald-400'
                : flashMode === 'indigo'
                ? 'animate-flash-indigo border-brand-400'
                : ''
            }`}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/80">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {selectedAsset.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {draftContent.kind === 'ad_copy'
                    ? CHANNEL_SPECS[draftContent.channel].limitNote
                    : draftContent.kind === 'registration_form'
                    ? 'Must include an email-consent checkbox field to pass Step 4 compliance.'
                    : 'Landing page hero copy, event details, highlights, and holistic admissions disclaimer.'}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-all duration-200 ${
                  liveIssues.length > 0
                    ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                    : selectedAsset.status === 'APPROVED' && !dirty
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 animate-scale-in'
                    : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                }`}
              >
                {liveIssues.length > 0 ? (
                  <>
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Compliance Blocked
                  </>
                ) : selectedAsset.status === 'APPROVED' && !dirty ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approved
                  </>
                ) : (
                  'Draft · Needs Approval'
                )}
              </span>
            </div>

            <div className="p-5 space-y-5">
              {/* Compliance Check Banner */}
              {liveIssues.length > 0 ? (
                <div
                  key={`issues-${shakeKey}`}
                  className={`rounded-xl border border-rose-200 bg-rose-50 p-4 ${
                    shakeKey > 0 ? 'animate-shake' : 'animate-fade-in'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-rose-800 mb-2">
                    <AlertTriangle className="h-4 w-4" />
                    Approval Blocked — {liveIssues.length} Compliance Issue
                    {liveIssues.length > 1 ? 's' : ''} Found (Server-Enforced)
                  </div>
                  <ul className="space-y-1.5 text-xs text-rose-700 list-disc pl-5">
                    {liveIssues.map((issue, idx) => (
                      <li key={`${issue.code}-${idx}`}>
                        <span className="font-semibold uppercase text-[10px] tracking-wide mr-1.5 bg-rose-100 px-1.5 py-0.5 rounded">
                          {issue.field}
                        </span>
                        {issue.message}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 flex items-center gap-2 text-xs font-medium text-emerald-800 animate-fade-in">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  All Step 4 compliance checks passed (character limits, no admission/outcome promises, email consent verified).
                </div>
              )}

              {feedback && (
                <div
                  key={feedback.text}
                  className={`rounded-lg px-4 py-2.5 text-xs font-medium border animate-fade-in-up ${
                    feedback.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              {/* AD COPY EDITOR */}
              {draftContent.kind === 'ad_copy' && (() => {
                const spec = CHANNEL_SPECS[draftContent.channel];
                return (
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-700">
                          {draftContent.channel === 'email' ? 'Subject Line' : 'Headline'}
                        </label>
                        <div className="flex items-center gap-2">
                          {!isLaunched && draftContent.headline.length > spec.limits.headline && (
                            <button
                              type="button"
                              onClick={() =>
                                updateDraft({
                                  ...draftContent,
                                  headline: truncateClean(draftContent.headline, spec.limits.headline),
                                })
                              }
                              className="rounded bg-rose-100 dark:bg-rose-900/50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-200 transition"
                            >
                              Trim to {spec.limits.headline}
                            </button>
                          )}
                          <CharCounter
                            count={draftContent.headline.length}
                            max={spec.limits.headline}
                          />
                        </div>
                      </div>
                      <input
                        type="text"
                        disabled={isLaunched}
                        className={`input-field ${
                          draftContent.headline.length > spec.limits.headline
                            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                            : ''
                        }`}
                        value={draftContent.headline}
                        onChange={(e) =>
                          updateDraft({ ...draftContent, headline: e.target.value })
                        }
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-700">
                          {draftContent.channel === 'email' ? 'Preheader' : 'Description'}
                        </label>
                        <div className="flex items-center gap-2">
                          {!isLaunched && draftContent.description.length > spec.limits.description && (
                            <button
                              type="button"
                              onClick={() =>
                                updateDraft({
                                  ...draftContent,
                                  description: truncateClean(
                                    draftContent.description,
                                    spec.limits.description
                                  ),
                                })
                              }
                              className="rounded bg-rose-100 dark:bg-rose-900/50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-200 transition"
                            >
                              Trim to {spec.limits.description}
                            </button>
                          )}
                          <CharCounter
                            count={draftContent.description.length}
                            max={spec.limits.description}
                          />
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        disabled={isLaunched}
                        className={`input-field resize-none ${
                          draftContent.description.length > spec.limits.description
                            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                            : ''
                        }`}
                        value={draftContent.description}
                        onChange={(e) =>
                          updateDraft({ ...draftContent, description: e.target.value })
                        }
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-700">
                          {draftContent.channel === 'email' ? 'Email Body' : 'Primary / Body Text'}
                        </label>
                        <CharCounter
                          count={draftContent.bodyText.length}
                          max={spec.limits.bodyText}
                        />
                      </div>
                      <textarea
                        rows={draftContent.channel === 'email' ? 6 : 3}
                        disabled={isLaunched}
                        className="input-field"
                        value={draftContent.bodyText}
                        onChange={(e) =>
                          updateDraft({ ...draftContent, bodyText: e.target.value })
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-semibold text-slate-700">
                            Call to Action
                          </label>
                          <CharCounter count={draftContent.cta.length} max={32} />
                        </div>
                        <input
                          type="text"
                          disabled={isLaunched}
                          className="input-field"
                          value={draftContent.cta}
                          onChange={(e) =>
                            updateDraft({ ...draftContent, cta: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Display URL
                        </label>
                        <input
                          type="text"
                          disabled={isLaunched}
                          className="input-field font-mono text-xs"
                          value={draftContent.displayUrl}
                          onChange={(e) =>
                            updateDraft({ ...draftContent, displayUrl: e.target.value })
                          }
                        />
                      </div>
                    </div>

                    {/* Live Preview Card */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                        Live {spec.shortLabel} Preview
                      </p>
                      <div className="rounded-lg bg-white border border-slate-200 p-4 space-y-1">
                        <p className="text-[11px] text-emerald-700 font-mono truncate">
                          {draftContent.displayUrl}
                        </p>
                        <p className="text-base font-semibold text-blue-700 leading-snug">
                          {draftContent.headline || 'Headline preview'}
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {draftContent.description || 'Description preview'}
                        </p>
                        <div className="pt-2">
                          <span className="inline-flex rounded-md bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700">
                            {draftContent.cta || 'Register'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* LANDING PAGE EDITOR */}
              {draftContent.kind === 'landing_page' && (
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700">Hero Headline</label>
                      <CharCounter
                        count={draftContent.headline.length}
                        max={LANDING_PAGE_LIMITS.headline}
                      />
                    </div>
                    <input
                      type="text"
                      disabled={isLaunched}
                      className="input-field"
                      value={draftContent.headline}
                      onChange={(e) =>
                        updateDraft({ ...draftContent, headline: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700">Subheadline</label>
                      <CharCounter
                        count={draftContent.subheadline.length}
                        max={LANDING_PAGE_LIMITS.subheadline}
                      />
                    </div>
                    <textarea
                      rows={2}
                      disabled={isLaunched}
                      className="input-field resize-none"
                      value={draftContent.subheadline}
                      onChange={(e) =>
                        updateDraft({ ...draftContent, subheadline: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700">Hero Body</label>
                      <CharCounter
                        count={draftContent.heroBody.length}
                        max={LANDING_PAGE_LIMITS.heroBody}
                      />
                    </div>
                    <textarea
                      rows={3}
                      disabled={isLaunched}
                      className="input-field"
                      value={draftContent.heroBody}
                      onChange={(e) =>
                        updateDraft({ ...draftContent, heroBody: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Key Highlights (one per line)
                    </label>
                    <textarea
                      rows={4}
                      disabled={isLaunched}
                      className="input-field text-xs"
                      value={draftContent.highlights.join('\n')}
                      onChange={(e) =>
                        updateDraft({
                          ...draftContent,
                          highlights: e.target.value
                            .split('\n')
                            .filter((line) => line.length > 0),
                        })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-700">
                          CTA Button Label
                        </label>
                        <CharCounter
                          count={draftContent.ctaText.length}
                          max={LANDING_PAGE_LIMITS.ctaText}
                        />
                      </div>
                      <input
                        type="text"
                        disabled={isLaunched}
                        className="input-field"
                        value={draftContent.ctaText}
                        onChange={(e) =>
                          updateDraft({ ...draftContent, ctaText: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        URL Slug
                      </label>
                      <input
                        type="text"
                        disabled={isLaunched}
                        className="input-field font-mono text-xs"
                        value={draftContent.slug}
                        onChange={(e) =>
                          updateDraft({ ...draftContent, slug: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Compliance Disclaimer
                    </label>
                    <textarea
                      rows={2}
                      disabled={isLaunched}
                      className="input-field text-xs resize-none"
                      value={draftContent.disclaimer}
                      onChange={(e) =>
                        updateDraft({ ...draftContent, disclaimer: e.target.value })
                      }
                    />
                  </div>
                </div>
              )}

              {/* REGISTRATION FORM EDITOR */}
              {draftContent.kind === 'registration_form' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Form Title
                      </label>
                      <input
                        type="text"
                        disabled={isLaunched}
                        className="input-field"
                        value={draftContent.formTitle}
                        onChange={(e) =>
                          updateDraft({ ...draftContent, formTitle: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Submit Button Label
                      </label>
                      <input
                        type="text"
                        disabled={isLaunched}
                        className="input-field"
                        value={draftContent.submitLabel}
                        onChange={(e) =>
                          updateDraft({ ...draftContent, submitLabel: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Form Description
                    </label>
                    <textarea
                      rows={2}
                      disabled={isLaunched}
                      className="input-field resize-none"
                      value={draftContent.description}
                      onChange={(e) =>
                        updateDraft({ ...draftContent, description: e.target.value })
                      }
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-slate-700">
                        Form Fields ({draftContent.fields.length})
                      </label>
                      {!isLaunched && !hasEmailConsentField(draftContent) && (
                        <button
                          type="button"
                          onClick={addEmailConsentField}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Plus className="h-3 w-3" />
                          Restore Email-Consent Field
                        </button>
                      )}
                    </div>
                    <div className="space-y-2">
                      {draftContent.fields.map((field) => {
                        const isConsent = field.type === 'consent';
                        return (
                          <div
                            key={field.id}
                            className={`rounded-lg border px-3.5 py-2.5 flex items-start justify-between gap-3 ${
                              isConsent
                                ? 'border-emerald-200 bg-emerald-50/50'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-semibold text-slate-800">
                                  {field.label}
                                </span>
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-600">
                                  {field.type}
                                </span>
                                {isConsent && (
                                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                    email_consent
                                  </span>
                                )}
                                {field.required && (
                                  <span className="text-[10px] font-medium text-rose-600">
                                    required
                                  </span>
                                )}
                              </div>
                              {field.helperText && (
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  {field.helperText}
                                </p>
                              )}
                            </div>
                            {!isLaunched && (
                              <button
                                type="button"
                                title={`Remove ${field.label}`}
                                onClick={() => removeFormField(field.id)}
                                className="text-slate-400 hover:text-rose-600 p-1 rounded transition"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Action Bar */}
              {!isLaunched && (
                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={regenerating || approving}
                    onClick={handleRegenerate}
                    className="btn-secondary text-xs"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`} />
                    Regenerate ({provider})
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={!dirty || saving}
                      onClick={handleSave}
                      className="btn-secondary text-xs"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {saving ? 'Saving…' : 'Save Edit'}
                    </button>
                    <button
                      type="button"
                      disabled={approving || saving}
                      onClick={handleApprove}
                      title={
                        liveIssues.length > 0
                          ? 'Server will block approval until compliance issues are resolved'
                          : 'Approve this asset'
                      }
                      className={
                        liveIssues.length > 0
                          ? 'inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700 transition'
                          : 'btn-emerald text-xs'
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {approving
                        ? 'Checking…'
                        : liveIssues.length > 0
                        ? 'Approve (Blocked)'
                        : 'Approve Asset'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
