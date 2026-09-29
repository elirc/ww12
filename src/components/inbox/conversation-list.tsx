"use client";

import { formatDistanceToNowStrict } from "date-fns";
import type { InboxConversation } from "@/types/domain";

const slaStyles = {
  ON_TRACK: "bg-emerald-50 text-emerald-700",
  AT_RISK: "bg-amber-50 text-amber-700",
  BREACHED: "bg-orange-50 text-orange-700",
  PAUSED: "bg-slate-100 text-slate-600",
} as const;

export function ConversationList({
  conversations,
  selectedConversationId,
  onSelect,
}: {
  conversations: InboxConversation[];
  selectedConversationId: string | null;
  onSelect: (conversationId: string) => void;
}) {
  return (
    <aside className="glass-panel rounded-[28px] p-4">
      <div className="mb-4 flex items-center justify-between px-2">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[var(--muted)]">Unified Inbox</p>
          <h2 className="mt-1 text-lg font-semibold">Conversation queue</h2>
        </div>
        <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)]">
          {conversations.length} threads
        </span>
      </div>

      <div className="space-y-3">
        {conversations.map((conversation) => {
          const isSelected = conversation.id === selectedConversationId;

          return (
            <button
              key={conversation.id}
              className={`w-full rounded-[24px] border px-4 py-4 text-left transition ${
                isSelected
                  ? "border-[var(--accent)] bg-white shadow-[0_12px_30px_rgba(15,118,110,0.12)]"
                  : "border-transparent bg-white/55 hover:border-[var(--border)] hover:bg-white/80"
              }`}
              onClick={() => onSelect(conversation.id)}
              type="button"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{conversation.contact.fullName}</p>
                  <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{conversation.subject}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${slaStyles[conversation.slaState]}`}>
                  {conversation.slaState.replace("_", " ")}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--muted)]">
                <span>{conversation.openedViaChannel}</span>
                <span>{conversation.status}</span>
                <span>{conversation.priority}</span>
                {conversation.linkedChannels.map((channel) => (
                  <span key={`${conversation.id}-${channel}`}>{channel}</span>
                ))}
              </div>

              <p className="mt-4 text-sm leading-6 text-[var(--foreground)]/80">
                {conversation.lastMessagePreview ?? "No recent preview"}
              </p>

              <div className="mt-4 flex items-center justify-between text-xs text-[var(--muted)]">
                <span>{conversation.assignee ? `Assigned to ${conversation.assignee.name}` : "Unassigned"}</span>
                <span>{formatDistanceToNowStrict(new Date(conversation.lastActivityAt), { addSuffix: true })}</span>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
