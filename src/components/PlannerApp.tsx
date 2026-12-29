'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  Database,
  GraduationCap,
  LogOut,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  AssetContent,
  AuditEntry,
  Campaign,
  CampaignBrief,
  GeneratorProvider,
  User,
} from '@/types/domain';
import { api, type ProviderStatus } from '@/lib/api-client';
import type { StorageInfo } from '@/lib/store';
import { LoginView } from './LoginView';
import { AccessDeniedView } from './AccessDeniedView';
import { Stepper, type PlannerTab } from './Stepper';
import { BriefForm } from './BriefForm';
import { RecommendationsView } from './RecommendationsView';
import { DraftsView } from './DraftsView';
import { LaunchView } from './LaunchView';
import { AuditView } from './AuditView';
import { ChatPanel } from './ChatPanel';
import { ThemeToggle } from './ThemeToggle';
import { MagneticButton, SkeletonWorkspace } from './MotionPrimitives';

function statusBadge(status: Campaign['status']) {
  switch (status) {
    case 'LAUNCHED':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
    case 'PLAN_APPROVED':
      return 'bg-indigo-50 text-indigo-700 ring-indigo-200';
    default:
      return 'bg-amber-50 text-amber-700 ring-amber-200';
  }
}

function statusLabel(status: Campaign['status']) {
  switch (status) {
    case 'LAUNCHED':
      return 'LIVE';
    case 'PLAN_APPROVED':
      return 'DRAFTS';
    case 'RECOMMENDATIONS':
      return 'PLAN';
    default:
      return 'BRIEF';
  }
}

export function PlannerApp() {
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [demoUsers, setDemoUsers] = useState<User[]>([]);
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [provider, setProvider] = useState<GeneratorProvider>('template');

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [campaignQuery, setCampaignQuery] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [creatingNew, setCreatingNew] = useState(false);
  const [activeTab, setActiveTab] = useState<PlannerTab>('drafts');
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const activeCampaign = creatingNew
    ? null
    : campaigns.find((c) => c.id === activeId) ?? null;

  const showToast = useCallback((type: 'ok' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  }, []);

  const loadWorkspace = useCallback(async () => {
    const [campRes, auditRes, provRes] = await Promise.all([
      api.listCampaigns(),
      api.listAudit(),
      api.providers(),
    ]);
    setCampaigns(campRes.campaigns);
    setAuditLogs(auditRes.logs);
    setProviders(provRes.providers);
    if (campRes.campaigns.length > 0) {
      setActiveId((prev) =>
        prev && campRes.campaigns.some((c) => c.id === prev)
          ? prev
          : campRes.campaigns[0].id
      );
      const first = campRes.campaigns[0];
      setActiveTab((prevTab) => {
        if (prevTab !== 'brief') return prevTab;
        if (first.status === 'LAUNCHED') return 'launch';
        if (first.status === 'PLAN_APPROVED') return 'drafts';
        return 'recommendations';
      });
    } else {
      setCreatingNew(true);
      setActiveTab('brief');
    }
  }, []);

  const refreshAudit = useCallback(async () => {
    const res = await api.listAudit();
    setAuditLogs(res.logs);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const me = await api.me();
        setDemoUsers(me.demoUsers);
        setStorageInfo(me.storage);
        setUser(me.user);
        if (me.user && me.user.role === 'MARKETING') {
          await loadWorkspace();
        }
      } finally {
        setInitializing(false);
      }
    })();
  }, [loadWorkspace]);

  function replaceCampaign(updated: Campaign) {
    setCampaigns((prev) => {
      const exists = prev.some((c) => c.id === updated.id);
      if (!exists) return [updated, ...prev];
      return prev.map((c) => (c.id === updated.id ? updated : c));
    });
    setActiveId(updated.id);
    setCreatingNew(false);
    void refreshAudit();
  }

  async function handleLogin(userId: string) {
    const res = await api.login(userId);
    setUser(res.user);
    if (res.user.role === 'MARKETING') {
      await loadWorkspace();
    } else {
      setCampaigns([]);
      setAuditLogs([]);
    }
  }

  async function handleLogout() {
    await api.logout();
    setUser(null);
    setCampaigns([]);
    setAuditLogs([]);
    setActiveId(null);
    setCreatingNew(false);
    setChatOpen(false);
  }

  function selectCampaign(campaign: Campaign) {
    setCreatingNew(false);
    setActiveId(campaign.id);
    if (campaign.status === 'LAUNCHED') setActiveTab('launch');
    else if (campaign.status === 'PLAN_APPROVED') setActiveTab('drafts');
    else if (campaign.status === 'RECOMMENDATIONS') setActiveTab('recommendations');
    else setActiveTab('brief');
  }

  function startNewCampaign() {
    setCreatingNew(true);
    setActiveTab('brief');
  }

  async function handleCreateBrief(brief: CampaignBrief) {
    const res = await api.createCampaign(brief, provider);
    replaceCampaign(res.campaign);
    setActiveTab('recommendations');
    showToast('ok', `Generated ${res.campaign.recommendations.length} recommendations.`);
  }

  async function handleUpdateRec(recId: string, patch: { selected?: boolean; budget?: number }) {
    if (!activeCampaign) return;
    const res = await api.updateRecommendation(activeCampaign.id, recId, patch);
    replaceCampaign(res.campaign);
  }

  async function handleRegenerateRecs() {
    if (!activeCampaign) return;
    const res = await api.regenerateRecommendations(activeCampaign.id, provider);
    replaceCampaign(res.campaign);
    showToast('ok', 'Recommendations reset.');
  }

  async function handleApprovePlan() {
    if (!activeCampaign) return;
    const res = await api.approvePlan(activeCampaign.id, provider);
    replaceCampaign(res.campaign);
    setActiveTab('drafts');
    showToast('ok', `Plan approved! Generated ${res.campaign.assets.length} draft assets.`);
  }

  async function handleEditAsset(assetId: string, content: AssetContent) {
    if (!activeCampaign) return;
    const res = await api.editAsset(activeCampaign.id, assetId, content);
    replaceCampaign(res.campaign);
  }

  async function handleApproveAsset(assetId: string) {
    if (!activeCampaign) return;
    const res = await api.approveAsset(activeCampaign.id, assetId);
    replaceCampaign(res.campaign);
    showToast('ok', 'Asset approved.');
  }

  async function handleRegenerateAsset(assetId: string, chosenProvider: GeneratorProvider) {
    if (!activeCampaign) return;
    const res = await api.regenerateAsset(activeCampaign.id, assetId, chosenProvider);
    replaceCampaign(res.campaign);
    showToast('ok', 'Asset regenerated.');
  }

  async function handleLaunch(confirmed: boolean) {
    if (!activeCampaign) return;
    const res = await api.launchCampaign(activeCampaign.id, confirmed);
    replaceCampaign(res.campaign);
    setActiveTab('launch');
    showToast('ok', 'Campaign launched (simulated)!');
  }

  async function handleDeleteCampaign(campaign: Campaign) {
    await api.deleteCampaign(campaign.id);
    setCampaigns((prev) => {
      const next = prev.filter((c) => c.id !== campaign.id);
      if (activeId === campaign.id) {
        setActiveId(next[0]?.id ?? null);
        if (next.length === 0) {
          setCreatingNew(true);
          setActiveTab('brief');
        }
      }
      return next;
    });
    void refreshAudit();
    showToast('ok', `Deleted "${campaign.brief.title}".`);
  }

  if (initializing) {
    return <SkeletonWorkspace />;
  }

  if (!user) {
    return <LoginView demoUsers={demoUsers} onLogin={handleLogin} />;
  }

  if (user.role !== 'MARKETING') {
    return <AccessDeniedView user={user} onLogout={handleLogout} />;
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f4f6fc] dark:dark-aurora-bg transition-colors duration-500">
      {/* Left Sidebar */}
      <aside className="lg:w-72 bg-white dark:bg-[#090e1c]/95 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/10 flex flex-col shrink-0 transition-colors duration-300">
        {/* Brand */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white flex items-center justify-center shadow-[0_0_16px_-4px_rgba(34,211,238,0.5)]">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white leading-none">EDMO 360</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-none">Connected University</p>
            </div>
          </div>
          <span className="rounded-full bg-brand-50 dark:bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-brand-700 dark:text-cyan-300">
            PLANNER
          </span>
        </div>

        {/* New Campaign Button */}
        <div className="p-3.5">
          <button
            type="button"
            onClick={startNewCampaign}
            className="w-full btn-primary py-2.5 text-xs"
          >
            <Plus className="h-4 w-4" />
            New Event Campaign Brief
          </button>
        </div>

        {/* Campaign List */}
        <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
          <div className="px-1 pb-2">
            <input
              type="text"
              placeholder="Filter campaigns…"
              value={campaignQuery}
              onChange={(e) => setCampaignQuery(e.target.value)}
              className="input-field py-1.5 text-xs"
            />
          </div>
          <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Campaigns ({campaigns.length})
          </p>
          {campaigns
            .filter((c) => {
              if (!campaignQuery.trim()) return true;
              const q = campaignQuery.toLowerCase();
              return (
                c.brief.title.toLowerCase().includes(q) ||
                c.brief.program.toLowerCase().includes(q)
              );
            })
            .map((camp) => {
            const isSelected = !creatingNew && activeId === camp.id;
            return (
              <div
                key={camp.id}
                className={`group flex items-start justify-between gap-2 rounded-xl px-3 py-2.5 cursor-pointer transition-all duration-200 ${
                  isSelected
                    ? 'bg-brand-50/80 border border-brand-200 dark:bg-cyan-500/15 dark:border-cyan-400/40'
                    : 'hover:bg-slate-50 dark:hover:bg-white/5 border border-transparent'
                }`}
                onClick={() => selectCampaign(camp)}
              >
                <div className="min-w-0">
                  <p
                    className={`text-xs font-semibold truncate ${
                      isSelected
                        ? 'text-brand-800 dark:text-cyan-100'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {camp.brief.title}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span
                      className={`inline-flex rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wide ring-1 ${statusBadge(
                        camp.status
                      )}`}
                    >
                      {statusLabel(camp.status)}
                    </span>
                    <span className="text-[10px] text-slate-500 truncate">
                      {camp.brief.program}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  title="Delete campaign"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleDeleteCampaign(camp);
                  }}
                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 p-1 rounded transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Storage Mode, Live API Status & Active User */}
        <div className="border-t border-slate-100 dark:border-white/10 p-3.5 space-y-3 bg-slate-50/50 dark:bg-black/20">
          {storageInfo && (
            <div className="space-y-1.5 px-1">
              <div className="flex items-center gap-2 text-[10px] text-emerald-700 dark:text-emerald-300 font-medium">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span>Backend API connected</span>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                <Database className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="truncate">
                  Store:{' '}
                  <strong className="text-slate-700 dark:text-slate-200 font-mono">{storageInfo.mode}</strong>
                  {!storageInfo.durable && ' (ephemeral /tmp)'}
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-2.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{user.name}</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out / Switch role"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-white shrink-0 transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-white/90 dark:bg-[#0b1020]/90 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-5 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3 transition-colors duration-300">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg lg:text-xl font-semibold tracking-tight text-slate-900 dark:text-white truncate">
                {activeCampaign ? activeCampaign.brief.title : 'New Event Campaign Brief'}
              </h1>
              {activeCampaign && (
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide ring-1 ${statusBadge(
                    activeCampaign.status
                  )}`}
                >
                  {statusLabel(activeCampaign.status)}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {activeCampaign
                ? `${activeCampaign.brief.eventType} · ${activeCampaign.brief.program} · Goal: ${activeCampaign.brief.registrationGoal} registrations`
                : 'Turn an event brief into approved, compliant, ready-to-launch campaigns.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <MagneticButton
              type="button"
              onClick={() => setChatOpen(true)}
              className="btn-ai"
            >
              <Bot className="h-4 w-4 animate-bob" />
              Ask AI Planner
            </MagneticButton>
          </div>
        </header>

        {/* Workflow Stepper */}
        <div className="px-5 lg:px-8 pt-4">
          <Stepper activeTab={activeTab} onSelect={setActiveTab} campaign={activeCampaign} />
        </div>

        {/* Active View with Smooth Tab Transition */}
        <main
          key={`${activeCampaign?.id ?? 'new'}-${activeTab}`}
          className="flex-1 p-5 lg:p-8 pt-5 max-w-6xl w-full animate-fade-in-up"
        >
          {activeTab === 'brief' && (
            <BriefForm
              key={activeCampaign?.id ?? 'new'}
              initialBrief={activeCampaign?.brief}
              isReadOnly={Boolean(activeCampaign)}
              provider={provider}
              providers={providers}
              onProviderChange={setProvider}
              onSubmit={handleCreateBrief}
              onStartNew={startNewCampaign}
            />
          )}

          {activeTab === 'recommendations' && activeCampaign && (
            <RecommendationsView
              campaign={activeCampaign}
              onUpdateRec={handleUpdateRec}
              onRegenerate={handleRegenerateRecs}
              onApprovePlan={handleApprovePlan}
            />
          )}

          {activeTab === 'drafts' && activeCampaign && (
            <DraftsView
              campaign={activeCampaign}
              provider={provider}
              onEditAsset={handleEditAsset}
              onApproveAsset={handleApproveAsset}
              onRegenerateAsset={handleRegenerateAsset}
              onGoToLaunch={() => setActiveTab('launch')}
            />
          )}

          {activeTab === 'launch' && activeCampaign && (
            <LaunchView
              campaign={activeCampaign}
              onLaunch={handleLaunch}
              onJumpToDrafts={() => setActiveTab('drafts')}
            />
          )}

          {activeTab === 'audit' && (
            <AuditView
              logs={auditLogs}
              activeCampaignId={activeCampaign?.id}
              activeCampaignTitle={activeCampaign?.brief.title}
              onRefresh={refreshAudit}
            />
          )}
        </main>
      </div>

      {/* Floating Animated Toast */}
      {toast && (
        <div
          key={toast.text}
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl overflow-hidden shadow-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0d1324] animate-toast-in"
        >
          <div
            className={`px-4 py-3 text-xs font-medium flex items-center gap-2.5 ${
              toast.type === 'ok'
                ? 'text-emerald-800 dark:text-emerald-300'
                : 'text-rose-700 dark:text-rose-300'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                toast.type === 'ok' ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
            />
            <span>{toast.text}</span>
          </div>
          <div
            className={`h-0.5 animate-progress-shrink ${
              toast.type === 'ok' ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
          />
        </div>
      )}

      {/* Stretch Agentic Chat Drawer */}
      <ChatPanel
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        activeCampaign={activeCampaign}
        provider={provider}
        onCampaignUpdated={(updated, navTab) => {
          replaceCampaign(updated);
          if (navTab) setActiveTab(navTab);
        }}
      />
    </div>
  );
}
