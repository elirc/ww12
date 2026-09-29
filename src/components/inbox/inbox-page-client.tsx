"use client";

import { startTransition, useMemo, useState } from "react";
import type { SessionUser } from "@/types/domain";
import { ApiClientError } from "@/hooks/api-client";
import { useCannedResponses } from "@/hooks/useCannedResponses";
import { useContactTimeline } from "@/hooks/useContactTimeline";
import { useConversationActions } from "@/hooks/useConversationActions";
import { useConversationDetail } from "@/hooks/useConversationDetail";
import { useInbox } from "@/hooks/useInbox";
import { ContactTimeline } from "@/components/inbox/contact-timeline";
import { ConversationDetailPanel } from "@/components/inbox/conversation-detail";
import { ConversationList } from "@/components/inbox/conversation-list";

export function InboxPageClient({ viewer }: { viewer: SessionUser }) {
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const inboxQuery = useInbox({ status: statusFilter });
  const conversations = useMemo(() => inboxQuery.data ?? [], [inboxQuery.data]);
  const activeConversationId = useMemo(() => {
    if (!conversations.length) {
      return null;
    }

    return conversations.some((conversation) => conversation.id === selectedConversationId)
      ? selectedConversationId
      : conversations[0].id;
  }, [conversations, selectedConversationId]);
  const conversationDetailQuery = useConversationDetail(activeConversationId);
  const selectedContactId = conversationDetailQuery.data?.contact.id ?? null;
  const cannedResponsesQuery = useCannedResponses();
  const contactTimelineQuery = useContactTimeline(selectedContactId);
  const actions = useConversationActions(activeConversationId, selectedContactId);

  const summary = useMemo(
    () => ({
      total: conversations.length,
      breached: conversations.filter((conversation) => conversation.slaState === "BREACHED").length,
      bots: conversations.filter((conversation) => conversation.assignee?.role === "BOT").length,
    }),
    [conversations],
  );

  async function runAction(action: () => Promise<void>) {
    try {
      setActionError(null);
      await action();
    } catch (error) {
      setActionError(error instanceof ApiClientError ? error.message : "Action failed.");
    }
  }

  return (
    <main className="min-h-screen px-4 py-5 md:px-6">
      <header className="glass-panel mb-4 flex flex-col gap-4 rounded-[28px] px-5 py-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-[var(--muted)]">OmniInbox</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Unified inbox for every support channel</h1>
          <p className="mt-3 text-sm leading-7 text-[var(--muted)]">
            Signed in as {viewer.name} · {viewer.organizationRole}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {[
            ["Open threads", summary.total.toString()],
            ["Breached SLA", summary.breached.toString()],
            ["Bot-owned", summary.bots.toString()],
          ].map(([label, value]) => (
            <article key={label} className="rounded-[22px] bg-white/70 px-4 py-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--muted)]">{label}</p>
              <p className="mt-1 text-xl font-semibold">{value}</p>
            </article>
          ))}
          <button
            className="rounded-[22px] border border-[var(--border)] px-4 py-3 text-sm font-semibold"
            onClick={async () => {
              await fetch("/api/auth/logout", { method: "POST" });
              window.location.href = "/login";
            }}
            type="button"
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="mb-4 flex flex-wrap gap-2">
        {[
          { label: "All", value: undefined },
          { label: "Open", value: "OPEN" },
          { label: "Pending", value: "PENDING" },
          { label: "Resolved", value: "RESOLVED" },
          { label: "Closed", value: "CLOSED" },
        ].map((filter) => (
          <button
            key={filter.label}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              statusFilter === filter.value
                ? "bg-[var(--foreground)] text-white"
                : "glass-panel text-[var(--foreground)]"
            }`}
            onClick={() => setStatusFilter(filter.value)}
            type="button"
          >
            {filter.label}
          </button>
        ))}
      </div>

      <section className="app-grid">
        <ConversationList
          conversations={conversations}
          selectedConversationId={activeConversationId}
          onSelect={(conversationId) => {
            startTransition(() => {
              setSelectedConversationId(conversationId);
            });
          }}
        />

        <ConversationDetailPanel
          cannedResponses={cannedResponsesQuery.data ?? []}
          conversation={conversationDetailQuery.data}
          errorMessage={actionError}
          isMutating={
            actions.postReply.isPending ||
            actions.addNote.isPending ||
            actions.assignConversation.isPending ||
            actions.updateStatus.isPending
          }
          onReply={(input) => runAction(async () => void (await actions.postReply.mutateAsync(input)))}
          onNote={(input) => runAction(async () => void (await actions.addNote.mutateAsync(input)))}
          onAssign={(input) => runAction(async () => void (await actions.assignConversation.mutateAsync(input)))}
          onStatusChange={(input) => runAction(async () => void (await actions.updateStatus.mutateAsync(input)))}
        />

        <ContactTimeline timeline={contactTimelineQuery.data} isLoading={contactTimelineQuery.isLoading} />
      </section>
    </main>
  );
}
