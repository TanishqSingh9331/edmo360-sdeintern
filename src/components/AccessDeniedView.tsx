'use client';

import { useState } from 'react';
import { LogOut, ShieldAlert, Terminal } from 'lucide-react';
import type { User } from '@/types/domain';

interface AccessDeniedViewProps {
  user: User;
  onLogout: () => Promise<void>;
}

export function AccessDeniedView({ user, onLogout }: AccessDeniedViewProps) {
  const [probeResult, setProbeResult] = useState<{
    status: number;
    body: unknown;
    endpoint: string;
  } | null>(null);
  const [probing, setProbing] = useState(false);

  async function probeApi(endpoint: string, method: 'GET' | 'POST' = 'GET') {
    setProbing(true);
    try {
      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: method === 'POST' ? JSON.stringify({}) : undefined,
      });
      const body = await res.json().catch(() => ({}));
      setProbeResult({ status: res.status, body, endpoint: `${method} ${endpoint}` });
    } finally {
      setProbing(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f7fb] flex items-center justify-center p-6">
      <div className="w-full max-w-xl card p-8 animate-scale-in">
        <div className="flex items-start justify-between gap-4">
          <div className="h-12 w-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
            HTTP 403 · Role Restricted
          </span>
        </div>

        <h1 className="mt-5 text-xl font-semibold text-slate-900">
          Campaign Planner Access Restricted
        </h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          You are signed in as <span className="font-medium text-slate-900">{user.name}</span>{' '}
          (<span className="font-mono text-xs">{user.email}</span>) with the{' '}
          <span className="font-medium text-slate-900">Admissions Advisor</span> role.
          Per Connected University governance policy, only <span className="font-medium">Marketing</span>{' '}
          users may access briefs, budgets, ad drafts, approvals, or campaign launches—through the UI or the API.
        </p>

        {/* Live Server RBAC Verification */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-3">
            <Terminal className="h-3.5 w-3.5" />
            Verify Server-Side Enforcement
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={probing}
              onClick={() => probeApi('/api/campaigns', 'GET')}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              Test GET /api/campaigns
            </button>
            <button
              type="button"
              disabled={probing}
              onClick={() => probeApi('/api/audit', 'GET')}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              Test GET /api/audit
            </button>
            <button
              type="button"
              disabled={probing}
              onClick={() => probeApi('/api/chat', 'POST')}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              Test POST /api/chat
            </button>
          </div>

          {probeResult && (
            <div
              key={`${probeResult.endpoint}-${probeResult.status}`}
              className="mt-3 rounded-lg bg-slate-900 p-3 text-xs font-mono text-slate-100 overflow-x-auto animate-fade-in-up"
            >
              <div className="flex items-center justify-between text-slate-400 mb-1.5">
                <span>{probeResult.endpoint}</span>
                <span className="text-rose-400 font-semibold">
                  Status: {probeResult.status}
                </span>
              </div>
              <pre className="whitespace-pre-wrap break-all">
                {JSON.stringify(probeResult.body, null, 2)}
              </pre>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end">
          <button type="button" onClick={onLogout} className="btn-primary">
            <LogOut className="h-4 w-4" />
            Sign Out &amp; Switch Role
          </button>
        </div>
      </div>
    </div>
  );
}
