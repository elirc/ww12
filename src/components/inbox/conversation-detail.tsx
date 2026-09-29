"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import type { CannedResponseSummary, ConversationDetail, ConversationStatus } from "@/types/domain";
import { conversationStatuses } from "@/types/domain";

const channelOptions = ["EMAIL", "CHAT", "SMS", "SOCIAL"] as const;

export function ConversationDetailPanel({
  conversation,
  cannedResponses,
  errorMessage,
  onReply,
  onNote,
  onAssign,
  onStatusChange,
  isMutating,
}: {
  conversation: ConversationDetail | undefined;
  cannedResponses: CannedResponseSummary[];
  errorMessage: string | null;
  onReply: (input: { body: string; channel: "EMAIL" | "CHAT" | "SMS" | "SOCIAL" }) => Promise<void>;
  onNote: (input: { body: string }) => Promise<void>;
  onAssign: (input: { assigneeId: string; reason: string }) => Promise<void>;
  onStatusChange: (input: { status: ConversationStatus }) => Promise<void>;
  isMutating: boolean;
}) {
  const [replyBody, setReplyBody] = useState("");
  const [replyChannel, setReplyChannel] = useState<"EMAIL" | "CHAT" | "SMS" | "SOCIAL">("EMAIL");
  const [noteBody, setNoteBody] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [handoffReason, setHandoffReason] = useState("");

  const matchingResponses = useMemo(() => {
    if (!conversation) {
      return [];
    }

    return cannedResponses.filter(
      (response) => response.channel === null || response.channel === conversation.openedViaChannel,
    );
  }, [cannedResponses, conversation]);

  if (!conversation) {
    return (
      <section className="glass-panel rounded-[28px] p-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[var(--muted)]">Conversation</p>
        <h2 className="mt-3 text-2xl font-semibold">Select a thread to inspect it</h2>
        <p className="mt-3 max-w-xl text-sm leading-7 text-[var(--muted)]">
          The middle panel shows the canonical conversation entity: messages across channels, internal notes, SLA state,
          assignment history, and the current operational controls.
        </p>
      </section>
    );
  }

  return (
    <section className="glass-panel rounded-[28px] p-5">
      <div className="border-b border-[var(--border)] pb-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[var(--muted)]">Conversation Record</p>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">{conversation.subject}</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
              {conversation.contact.fullName} · {conversation.contact.company ?? "Independent customer"} ·{" "}
              {conversation.assignee ? `Owned by ${conversation.assignee.name}` : "Unassigned"}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)]">
              {conversation.openedViaChannel}
            </span>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[var(--foreground)]">
              {conversation.status}
            </span>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[var(--foreground)]">
              {conversation.priority}
            </span>
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {[
            ["SLA", conversation.slaState.replace("_", " ")],
            [
              "Due",
              conversation.activeDueAt ? format(new Date(conversation.activeDueAt), "MMM d, HH:mm") : "Paused",
            ],
            ["Channels", conversation.linkedIdentities.map((identity) => identity.channel).join(" • ")],
          ].map(([label, value]) => (
            <article key={label} className="rounded-[22px] border border-[var(--border)] bg-white/70 p-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[var(--muted)]">{label}</p>
              <p className="mt-2 text-sm font-semibold">{value}</p>
            </article>
          ))}
        </div>
      </div>

      {errorMessage ? <p className="mt-4 rounded-2xl bg-orange-50 px-4 py-3 text-sm text-orange-700">{errorMessage}</p> : null}

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
        <div className="space-y-5">
          <section className="rounded-[24px] border border-[var(--border)] bg-white/70 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">History</h3>
              <span className="text-xs text-[var(--muted)]">{conversation.messages.length} messages</span>
            </div>

            <div className="mt-4 space-y-3">
              {conversation.messages.map((message) => (
                <article key={message.id} className="rounded-[20px] bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold">
                      {message.authorKind}
                      {message.authorName ? ` · ${message.authorName}` : ""}
                    </p>
                    <span className="font-mono text-[11px] text-[var(--muted)]">
                      {message.channel} · {format(new Date(message.sentAt), "MMM d, HH:mm")}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-7">{message.body}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-[24px] border border-[var(--border)] bg-white/70 p-4">
            <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">Internal notes</h3>

            <div className="mt-4 space-y-3">
              {conversation.notes.map((note) => (
                <article key={note.id} className="rounded-[20px] bg-amber-50/70 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold">{note.authorName}</p>
                    <span className="font-mono text-[11px] text-[var(--muted)]">
                      {format(new Date(note.createdAt), "MMM d, HH:mm")}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-7">{note.body}</p>
                </article>
              ))}
            </div>

            <form
              className="mt-4 space-y-3"
              onSubmit={async (event) => {
                event.preventDefault();
                if (!noteBody.trim()) {
                  return;
                }
                await onNote({ body: noteBody });
                setNoteBody("");
              }}
            >
              <textarea
                className="min-h-28 w-full rounded-[20px] border border-[var(--border)] bg-white px-4 py-3 outline-none focus:border-[var(--accent)]"
                placeholder="Add internal context for the next teammate..."
                value={noteBody}
                onChange={(event) => setNoteBody(event.target.value)}
              />
              <button
                className="rounded-2xl bg-[var(--foreground)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
                disabled={isMutating}
                type="submit"
              >
                Save note
              </button>
            </form>
          </section>
        </div>

        <div className="space-y-5">
          <section className="rounded-[24px] border border-[var(--border)] bg-white/70 p-4">
            <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">Reply</h3>

            <div className="mt-3 grid gap-3">
              <select
                className="rounded-[18px] border border-[var(--border)] bg-white px-4 py-3"
                value={replyChannel}
                onChange={(event) => setReplyChannel(event.target.value as typeof replyChannel)}
              >
                {channelOptions.map((channel) => (
                  <option key={channel} value={channel}>
                    {channel}
                  </option>
                ))}
              </select>

              <select
                className="rounded-[18px] border border-[var(--border)] bg-white px-4 py-3"
                defaultValue=""
                onChange={(event) => {
                  const selected = matchingResponses.find((response) => response.id === event.target.value);
                  if (selected) {
                    setReplyBody(selected.body);
                  }
                }}
              >
                <option value="">Apply canned response</option>
                {matchingResponses.map((response) => (
                  <option key={response.id} value={response.id}>
                    {response.title}
                  </option>
                ))}
              </select>

              <form
                className="space-y-3"
                onSubmit={async (event) => {
                  event.preventDefault();
                  if (!replyBody.trim()) {
                    return;
                  }
                  await onReply({ body: replyBody, channel: replyChannel });
                  setReplyBody("");
                }}
              >
                <textarea
                  className="min-h-32 w-full rounded-[20px] border border-[var(--border)] bg-white px-4 py-3 outline-none focus:border-[var(--accent)]"
                  placeholder="Send an outbound reply..."
                  value={replyBody}
                  onChange={(event) => setReplyBody(event.target.value)}
                />
                <button
                  className="w-full rounded-2xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
                  disabled={isMutating}
                  type="submit"
                >
                  Send reply
                </button>
              </form>
            </div>
          </section>

          <section className="rounded-[24px] border border-[var(--border)] bg-white/70 p-4">
            <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">Ownership</h3>

            <form
              className="mt-3 space-y-3"
              onSubmit={async (event) => {
                event.preventDefault();
                if (!assigneeId || !handoffReason.trim()) {
                  return;
                }
                await onAssign({ assigneeId, reason: handoffReason });
                setHandoffReason("");
              }}
            >
              <select
                className="w-full rounded-[18px] border border-[var(--border)] bg-white px-4 py-3"
                value={assigneeId}
                onChange={(event) => setAssigneeId(event.target.value)}
              >
                <option value="">Assign to teammate or bot</option>
                {conversation.assignableUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} · {user.role}
                  </option>
                ))}
              </select>
              <textarea
                className="min-h-24 w-full rounded-[20px] border border-[var(--border)] bg-white px-4 py-3 outline-none focus:border-[var(--accent)]"
                placeholder="Explain why this handoff is happening..."
                value={handoffReason}
                onChange={(event) => setHandoffReason(event.target.value)}
              />
              <button
                className="w-full rounded-2xl border border-[var(--foreground)] px-4 py-3 text-sm font-semibold text-[var(--foreground)] disabled:opacity-50"
                disabled={isMutating}
                type="submit"
              >
                Reassign thread
              </button>
            </form>
          </section>

          <section className="rounded-[24px] border border-[var(--border)] bg-white/70 p-4">
            <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">Status</h3>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {conversationStatuses.map((status) => (
                <button
                  key={status}
                  className={`rounded-2xl px-3 py-3 text-sm font-semibold ${
                    status === conversation.status
                      ? "bg-[var(--foreground)] text-white"
                      : "border border-[var(--border)] bg-white text-[var(--foreground)]"
                  }`}
                  disabled={isMutating || status === conversation.status}
                  onClick={() => onStatusChange({ status })}
                  type="button"
                >
                  {status}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-[24px] border border-[var(--border)] bg-white/70 p-4">
            <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">Handoff history</h3>
            <div className="mt-3 space-y-3">
              {conversation.assignmentHistory.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">No handoffs yet.</p>
              ) : null}

              {conversation.assignmentHistory.map((event) => (
                <article key={event.id} className="rounded-[20px] bg-white p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold">{event.changedByName}</p>
                    <span className="font-mono text-[11px] text-[var(--muted)]">
                      {format(new Date(event.createdAt), "MMM d, HH:mm")}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6">{event.reason}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
