'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  Campaign,
  ChatPendingConfirmation,
  GeneratorProvider,
} from '@/types/domain';
import { api } from '@/lib/api-client';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  executedActions?: string[];
  pendingConfirmation?: ChatPendingConfirmation;
  confirmed?: boolean;
}

interface ChatPanelProps {
  open: boolean;
  onClose: () => void;
  activeCampaign: Campaign | null;
  provider: GeneratorProvider;
  onCampaignUpdated: (campaign: Campaign, navigateToTab?: 'recommendations' | 'drafts' | 'launch') => void;
}

const STARTER_PROMPTS = [
  'Plan a webinar for the Online MBA on Jan 14 with $4,000',
  'Check status',
  'Approve all assets',
  'Launch campaign',
];

export function ChatPanel({
  open,
  onClose,
  activeCampaign,
  provider,
  onCampaignUpdated,
}: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg_welcome',
      role: 'assistant',
      text: 'Hi! I am the EDMO 360 planning agent for Connected University. Describe an event in plain language (for example, "Plan a webinar for the Online MBA on Jan 14 with $4,000"). I will always ask you to click Confirm before any approval or launch.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  if (!open) return null;

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await api.sendChat(trimmed, activeCampaign?.id, provider);
      if (res.campaign) {
        onCampaignUpdated(
          res.campaign,
          res.campaign.status === 'RECOMMENDATIONS' ? 'recommendations' : undefined
        );
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          executedActions: res.executedActions,
          pendingConfirmation: res.pendingConfirmation,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: `Error: ${err instanceof Error ? err.message : 'Unable to process request.'}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function handleConfirm(msgId: string, confirmation: ChatPendingConfirmation) {
    setConfirmingId(confirmation.id);
    try {
      if (confirmation.action === 'approve_plan') {
        const res = await api.approvePlan(confirmation.campaignId, provider);
        onCampaignUpdated(res.campaign, 'drafts');
        setMessages((prev) => [
          ...prev.map((m) => (m.id === msgId ? { ...m, confirmed: true } : m)),
          {
            id: `c_${Date.now()}`,
            role: 'assistant',
            text: `Plan approved! Generated ${res.campaign.assets.length} draft assets and moved you to the Drafts & Checks view.`,
            executedActions: ['Approved campaign plan', 'Generated drafts'],
          },
        ]);
      } else if (confirmation.action === 'approve_all_assets') {
        const eligible = (confirmation.items ?? []).filter((i) => !i.blocked);
        let latest: Campaign | null = null;
        const done: string[] = [];
        for (const item of eligible) {
          const res = await api.approveAsset(confirmation.campaignId, item.id);
          latest = res.campaign;
          done.push(`Approved ${item.label}`);
        }
        if (latest) onCampaignUpdated(latest, 'drafts');
        setMessages((prev) => [
          ...prev.map((m) => (m.id === msgId ? { ...m, confirmed: true } : m)),
          {
            id: `c_${Date.now()}`,
            role: 'assistant',
            text: `Approved ${done.length} compliant asset(s).${
              confirmation.items && confirmation.items.some((i) => i.blocked)
                ? ' Blocked assets remain in Draft until fixed.'
                : ''
            }`,
            executedActions: done,
          },
        ]);
      } else if (confirmation.action === 'launch_campaign') {
        const res = await api.launchCampaign(confirmation.campaignId, true);
        onCampaignUpdated(res.campaign, 'launch');
        setMessages((prev) => [
          ...prev.map((m) => (m.id === msgId ? { ...m, confirmed: true } : m)),
          {
            id: `c_${Date.now()}`,
            role: 'assistant',
            text: `Launch confirmed! ${res.campaign.launch?.items.length ?? 0} simulated assets are now live.`,
            executedActions: ['Launched campaigns (simulated)'],
          },
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: `Action blocked: ${err instanceof Error ? err.message : 'Unable to execute.'}`,
        },
      ]);
    } finally {
      setConfirmingId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      {/* Animated Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/25 backdrop-blur-[2px] animate-fade-in"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl flex flex-col animate-slide-in-right">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-brand-600 text-white flex items-center justify-center">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Agentic Planner Chat</h3>
            <p className="text-[11px] text-slate-500">
              Stretch · Confirm button before every approval/launch
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col animate-fade-in-up ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-brand-600 text-white rounded-br-sm'
                  : 'bg-slate-100 text-slate-800 rounded-bl-sm'
              }`}
            >
              {msg.text}
            </div>

            {msg.executedActions && msg.executedActions.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5 max-w-[90%]">
                {msg.executedActions.map((act) => (
                  <span
                    key={act}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 ring-1 ring-emerald-200"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {act}
                  </span>
                ))}
              </div>
            )}

            {msg.pendingConfirmation && (
              <div className="mt-2.5 w-full max-w-[95%] rounded-xl border border-brand-200 bg-brand-50/50 p-3.5 space-y-2.5">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 text-brand-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      {msg.pendingConfirmation.title}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {msg.pendingConfirmation.description}
                    </p>
                  </div>
                </div>

                {msg.pendingConfirmation.items && (
                  <ul className="space-y-1 text-[11px] bg-white rounded-lg border border-slate-200/80 p-2.5">
                    {msg.pendingConfirmation.items.map((item) => (
                      <li key={item.id} className="flex items-start justify-between gap-2">
                        <span className={item.blocked ? 'text-rose-700' : 'text-slate-700'}>
                          {item.label}
                        </span>
                        {item.blocked ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-rose-600 shrink-0">
                            <AlertTriangle className="h-3 w-3" />
                            Blocked
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-emerald-600 shrink-0">
                            Ready
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {msg.confirmed ? (
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirmed &amp; Executed
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={confirmingId === msg.pendingConfirmation.id}
                    onClick={() => handleConfirm(msg.id, msg.pendingConfirmation!)}
                    className="w-full btn-primary py-2 text-xs"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {confirmingId === msg.pendingConfirmation.id
                      ? 'Confirming…'
                      : msg.pendingConfirmation.confirmLabel}
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Starter Chips */}
      <div className="px-4 py-2 border-t border-slate-100 flex flex-wrap gap-1.5 bg-slate-50/40">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={sending}
            onClick={() => sendMessage(prompt)}
            className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600 hover:border-brand-400 hover:text-brand-700 transition"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="p-3.5 border-t border-slate-200 flex items-center gap-2 bg-white"
      >
        <input
          type="text"
          className="input-field py-2 text-xs"
          placeholder='e.g. "Plan a webinar for the Online MBA on Jan 14 with $4,000"'
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="btn-primary p-2.5 shrink-0"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
      </div>
    </div>
  );
}
