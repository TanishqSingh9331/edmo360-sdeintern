'use client';

import { useState } from 'react';
import { Calendar, Cpu, DollarSign, Sparkles, Target, Users } from 'lucide-react';
import type { CampaignBrief, EventType, GeneratorProvider } from '@/types/domain';
import { EVENT_TYPES, PROGRAMS } from '@/lib/constants';
import type { ProviderStatus } from '@/lib/api-client';

interface BriefFormProps {
  initialBrief?: CampaignBrief;
  isReadOnly?: boolean;
  provider: GeneratorProvider;
  providers: ProviderStatus[];
  onProviderChange: (p: GeneratorProvider) => void;
  onSubmit: (brief: CampaignBrief) => Promise<void>;
  onStartNew?: () => void;
}

const PRESETS: Array<{ label: string; brief: CampaignBrief }> = [
  {
    label: 'Online MBA Webinar ($4k)',
    brief: {
      eventType: 'Webinar',
      program: 'Online MBA',
      title: 'Online MBA Career & Curriculum Webinar',
      dateTime: '2027-01-14T18:00',
      audience: 'Mid-career managers and working professionals seeking flexible leadership degrees',
      registrationGoal: 120,
      paidBudget: 4000,
    },
  },
  {
    label: 'MS Cybersecurity Info Session ($2.5k)',
    brief: {
      eventType: 'Info Session',
      program: 'MS Cybersecurity',
      title: 'MS Cybersecurity Faculty Info Session',
      dateTime: '2027-01-28T17:30',
      audience: 'IT analysts, network engineers, and career switchers interested in security',
      registrationGoal: 80,
      paidBudget: 2500,
    },
  },
  {
    label: 'BS Computer Science Open House ($1.8k)',
    brief: {
      eventType: 'Virtual Open House',
      program: 'BS Computer Science',
      title: 'Spring Virtual Open House: BS Computer Science',
      dateTime: '2027-02-06T11:00',
      audience: 'High school seniors, transfer students, and parents exploring computing majors',
      registrationGoal: 95,
      paidBudget: 1800,
    },
  },
];

export function BriefForm({
  initialBrief,
  isReadOnly = false,
  provider,
  providers,
  onProviderChange,
  onSubmit,
  onStartNew,
}: BriefFormProps) {
  const [form, setForm] = useState<CampaignBrief>(
    initialBrief ?? {
      eventType: 'Webinar',
      program: 'Online MBA',
      title: '',
      dateTime: '2027-01-14T18:00',
      audience: '',
      registrationGoal: 100,
      paidBudget: 4000,
    }
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(form);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create campaign brief.');
    } finally {
      setSubmitting(false);
    }
  }

  function applyPreset(preset: CampaignBrief) {
    setForm(preset);
    setError(null);
  }

  return (
    <div className="space-y-5">
      {!isReadOnly && !initialBrief && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">Quick presets:</span>
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset.brief)}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:border-brand-400 hover:text-brand-700 transition"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card p-6 lg:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {initialBrief ? 'Event Brief Summary' : 'Create Event Campaign Brief'}
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {initialBrief
                ? 'Viewing the approved brief powering this campaign plan.'
                : 'Describe your Connected University event to generate 6 channel recommendations.'}
            </p>
          </div>
          {initialBrief && onStartNew && (
            <button type="button" onClick={onStartNew} className="btn-secondary text-xs">
              + Create New Brief
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Event Type
            </label>
            <select
              className="input-field"
              disabled={isReadOnly}
              value={form.eventType}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, eventType: e.target.value as EventType }))
              }
            >
              {EVENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Program
            </label>
            <input
              list="cu-programs"
              className="input-field"
              disabled={isReadOnly}
              required
              placeholder="e.g. Online MBA"
              value={form.program}
              onChange={(e) => setForm((prev) => ({ ...prev, program: e.target.value }))}
            />
            <datalist id="cu-programs">
              {PROGRAMS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Event Title
            </label>
            <input
              type="text"
              className="input-field"
              disabled={isReadOnly}
              required
              minLength={3}
              placeholder="e.g. Online MBA Executive Webinar: Leadership for Busy Professionals"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Date &amp; Time
            </label>
            <input
              type="datetime-local"
              className="input-field"
              disabled={isReadOnly}
              required
              value={form.dateTime}
              onChange={(e) => setForm((prev) => ({ ...prev, dateTime: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                <Target className="h-3.5 w-3.5 text-slate-400" />
                Registration Goal
              </label>
              <input
                type="number"
                min={5}
                max={50000}
                step={1}
                className="input-field"
                disabled={isReadOnly}
                required
                value={form.registrationGoal}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    registrationGoal: Number(e.target.value),
                  }))
                }
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                <DollarSign className="h-3.5 w-3.5 text-slate-400" />
                Paid Budget (USD)
              </label>
              <input
                type="number"
                min={0}
                max={1000000}
                step={50}
                className="input-field"
                disabled={isReadOnly}
                required
                value={form.paidBudget}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    paidBudget: Number(e.target.value),
                  }))
                }
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              Target Audience
            </label>
            <textarea
              rows={2}
              className="input-field resize-none"
              disabled={isReadOnly}
              required
              minLength={3}
              placeholder="e.g. Working professionals with 3–10 years of experience exploring flexible graduate degrees"
              value={form.audience}
              onChange={(e) => setForm((prev) => ({ ...prev, audience: e.target.value }))}
            />
          </div>
        </div>

        {/* Provider Selector */}
        {!isReadOnly && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-brand-600">
                <Cpu className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-800">Content Generator Provider</p>
                <p className="text-[11px] text-slate-500">
                  Both implementations satisfy the same <code className="font-mono">ContentGenerator</code> interface.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {providers.map((p) => {
                const active = provider === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!p.available}
                    title={p.description}
                    onClick={() => onProviderChange(p.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-brand-500 bg-brand-600 text-white'
                        : p.available
                        ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {p.id === 'template' ? 'Template (Offline)' : `LLM ${p.available ? '(Live)' : '(No Key)'}`}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!isReadOnly && (
          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="submit" disabled={submitting} className="btn-primary px-5 py-2.5">
              <Sparkles className="h-4 w-4" />
              {submitting ? 'Generating Plan…' : 'Generate Campaign Recommendations'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
