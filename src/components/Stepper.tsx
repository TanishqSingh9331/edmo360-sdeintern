'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  FileText,
  History,
  Rocket,
  Sparkles,
} from 'lucide-react';
import type { Campaign } from '@/types/domain';

export type PlannerTab = 'brief' | 'recommendations' | 'drafts' | 'launch' | 'audit';

interface StepperProps {
  activeTab: PlannerTab;
  onSelect: (tab: PlannerTab) => void;
  campaign: Campaign | null;
}

export function Stepper({ activeTab, onSelect, campaign }: StepperProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useEffect(() => {
    const el = tabRefs.current[activeTab];
    const container = containerRef.current;
    if (el && container) {
      setPill({
        left: el.offsetLeft,
        width: el.offsetWidth,
        ready: true,
      });
    }
  }, [activeTab, campaign?.status, campaign?.assets.length]);

  const hasRecs = Boolean(campaign && campaign.recommendations.length > 0);
  const planApproved =
    campaign?.status === 'PLAN_APPROVED' || campaign?.status === 'LAUNCHED';
  const isLaunched = campaign?.status === 'LAUNCHED';
  const approvedAssets = campaign?.assets.filter((a) => a.status === 'APPROVED').length ?? 0;
  const totalAssets = campaign?.assets.length ?? 0;
  const allApproved = totalAssets > 0 && approvedAssets === totalAssets;

  const steps: Array<{
    id: PlannerTab;
    label: string;
    sublabel: string;
    icon: typeof ClipboardList;
    enabled: boolean;
    done: boolean;
  }> = [
    {
      id: 'brief',
      label: '1. Brief',
      sublabel: campaign ? campaign.brief.program : 'New event',
      icon: ClipboardList,
      enabled: true,
      done: Boolean(campaign),
    },
    {
      id: 'recommendations',
      label: '2. Plan',
      sublabel: hasRecs
        ? `${campaign!.recommendations.filter((r) => r.selected).length} selected`
        : '4–6 channels',
      icon: Sparkles,
      enabled: hasRecs,
      done: planApproved,
    },
    {
      id: 'drafts',
      label: '3. Drafts & Checks',
      sublabel: totalAssets > 0 ? `${approvedAssets}/${totalAssets} approved` : 'Copy, LP & form',
      icon: FileText,
      enabled: planApproved && totalAssets > 0,
      done: allApproved,
    },
    {
      id: 'launch',
      label: '4. Launch',
      sublabel: isLaunched ? 'Live' : allApproved ? 'Ready' : 'Locked',
      icon: Rocket,
      enabled: planApproved,
      done: isLaunched,
    },
    {
      id: 'audit',
      label: 'Audit Log',
      sublabel: 'Who, when, what',
      icon: History,
      enabled: true,
      done: false,
    },
  ];

  return (
    <div ref={containerRef} className="relative flex items-center gap-2 overflow-x-auto pb-1">
      {pill.ready && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-1 rounded-xl border border-brand-500/80 bg-indigo-50/75 dark:border-cyan-400/70 dark:bg-cyan-500/15 shadow-[0_0_20px_-6px_rgba(34,211,238,0.55)] transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
          style={{ left: pill.left, width: pill.width }}
        />
      )}
      {steps.map((step) => {
        const Icon = step.icon;
        const isActive = activeTab === step.id;
        return (
          <button
            key={step.id}
            ref={(node) => {
              tabRefs.current[step.id] = node;
            }}
            type="button"
            disabled={!step.enabled}
            onClick={() => onSelect(step.id)}
            className={`relative z-10 group flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-all duration-250 shrink-0 ${
              isActive
                ? 'border-transparent bg-transparent text-brand-800 dark:text-cyan-100'
                : step.enabled
                ? 'border-slate-200 bg-white text-slate-700 hover:border-indigo-400 hover:bg-slate-50 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.96] dark:border-white/10 dark:bg-[#0d1324]/85 dark:text-slate-200 dark:hover:border-cyan-400/50 dark:hover:bg-slate-800/80'
                : 'border-slate-200/60 bg-slate-50 text-slate-400 cursor-not-allowed dark:border-white/5 dark:bg-slate-900/40 dark:text-slate-600'
            }`}
          >
            <div
              className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-300 ${
                step.done
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                  : isActive
                  ? 'bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white scale-110 shadow-[0_0_12px_rgba(34,211,238,0.6)]'
                  : 'bg-slate-100 text-slate-500 group-hover:scale-110 dark:bg-white/10 dark:text-slate-300'
              }`}
            >
              {step.done && step.id !== 'audit' ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Icon className="h-4 w-4" />
              )}
            </div>
            <div>
              <div className="text-xs font-semibold leading-tight whitespace-nowrap">
                {step.label}
              </div>
              <div
                className={`text-[11px] leading-tight mt-0.5 whitespace-nowrap ${
                  isActive
                    ? 'text-indigo-600 dark:text-cyan-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {step.sublabel}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
