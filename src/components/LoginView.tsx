'use client';

import { useState } from 'react';
import {
  ArrowRight,
  GraduationCap,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { User } from '@/types/domain';
import { ThemeToggle } from './ThemeToggle';

interface LoginViewProps {
  demoUsers: User[];
  onLogin: (userId: string) => Promise<void>;
}

export function LoginView({ demoUsers, onLogin }: LoginViewProps) {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSelect(userId: string) {
    setError(null);
    setLoadingId(userId);
    try {
      await onLogin(userId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
      {/* Left Brand Panel */}
      <div className="lg:w-[46%] bg-slate-900 text-white p-8 lg:p-14 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-sm">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight leading-none text-white">EDMO 360</p>
              <p className="text-xs text-slate-400 mt-0.5">Connected University</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300 border border-emerald-500/30">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            API Online
          </span>
        </div>

        <div className="my-12 lg:my-0 max-w-md animate-fade-in">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/15 border border-indigo-400/30 px-3 py-1 text-xs font-medium text-indigo-200 mb-6">
            <Sparkles className="h-3.5 w-3.5 text-indigo-300" />
            Agentic Admissions Marketing
          </div>
          <h1 className="text-3xl lg:text-4xl font-bold tracking-tight leading-tight text-white">
            Campaign Planner with Human-in-the-Loop Governance
          </h1>
          <p className="mt-4 text-sm lg:text-base text-slate-300 leading-relaxed">
            Turn event briefs into multi-channel plans, compliant ad copy, landing pages,
            and registration forms—while keeping people in control of every approval and launch.
          </p>

          <div className="mt-8 space-y-3">
            {[
              'Server-enforced compliance checks (Google 30/90 limits, promise blockers, email consent)',
              'Role-based access control separating Marketing from Admissions Advisors',
              'Immutable audit trail of every approval, edit, regeneration, and launch',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-sm text-slate-200">
                <ShieldCheck className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs text-slate-400">
          Fictional institution demo · <span className="font-mono text-slate-300">connected.example.edu</span>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="flex-1 flex flex-col justify-between p-6 lg:p-14">
        <div className="flex justify-end">
          <ThemeToggle />
        </div>

        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-md animate-fade-in">
            <div className="mb-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Demo SSO Portal
              </p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Choose a Connected University Role
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Sign in with a fictional{' '}
                <code className="text-xs bg-slate-200/70 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono text-slate-800 dark:text-slate-200">
                  @connected.example.edu
                </code>{' '}
                account to test both full Marketing access and Admissions Advisor RBAC enforcement.
              </p>
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/50 px-4 py-3 text-sm text-rose-700 dark:text-rose-200">
                {error}
              </div>
            )}

            <div className="space-y-3">
              {demoUsers.map((user) => {
                const isMarketing = user.role === 'MARKETING';
                return (
                  <button
                    key={user.id}
                    type="button"
                    disabled={loadingId !== null}
                    onClick={() => handleSelect(user.id)}
                    className={`w-full text-left card-interactive p-5 group transition-all duration-150 ${
                      isMarketing
                        ? 'hover:border-indigo-400 dark:hover:border-indigo-500'
                        : 'hover:border-amber-400 dark:hover:border-amber-500'
                    } disabled:opacity-60`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div
                          className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isMarketing
                              ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300'
                              : 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {isMarketing ? (
                            <UserCheck className="h-5 w-5" />
                          ) : (
                            <Lock className="h-5 w-5" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white">
                              {user.name}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                isMarketing
                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:ring-emerald-800'
                                  : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:ring-amber-800'
                              }`}
                            >
                              {isMarketing ? 'Full Access' : 'Restricted (403)'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                            {user.title}
                          </p>
                          <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1">
                            {user.email}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 group-hover:translate-x-0.5 transition mt-1 shrink-0" />
                    </div>
                  </button>
                );
              })}
            </div>

            <p className="mt-6 text-xs text-slate-500 dark:text-slate-400 text-center">
              Sessions are stored in an HTTP-only HMAC-signed cookie verified on every API call.
            </p>
          </div>
        </div>

        <div className="h-4" />
      </div>
    </div>
  );
}
