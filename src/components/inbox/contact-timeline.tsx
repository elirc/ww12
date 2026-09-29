"use client";

import { format } from "date-fns";
import type { ContactTimelineView } from "@/types/domain";

export function ContactTimeline({
  timeline,
  isLoading,
}: {
  timeline: ContactTimelineView | undefined;
  isLoading: boolean;
}) {
  return (
    <aside className="glass-panel rounded-[28px] p-5">
      <div className="border-b border-[var(--border)] pb-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-[var(--muted)]">Contact Timeline</p>
        <h2 className="mt-2 text-xl font-semibold">{timeline?.contact.fullName ?? "Select a contact"}</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          {timeline?.contact.company ?? "Cross-channel interaction history appears here."}
        </p>

        {timeline ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {timeline.contact.identities.map((identity) => (
              <span
                key={identity.id}
                className="rounded-full border border-[var(--border)] bg-white/75 px-3 py-1 text-xs font-medium"
              >
                {identity.channel}: {identity.label}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mt-4 space-y-3">
        {isLoading ? <p className="text-sm text-[var(--muted)]">Loading timeline...</p> : null}

        {!isLoading && timeline?.events.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No timeline events for this contact yet.</p>
        ) : null}

        {timeline?.events.map((event) => (
          <article key={event.id} className="rounded-[22px] border border-[var(--border)] bg-white/75 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)]">
                {event.type}
              </span>
              <span className="font-mono text-[11px] text-[var(--muted)]">
                {format(new Date(event.occurredAt), "MMM d, HH:mm")}
              </span>
            </div>
            <p className="mt-3 text-sm leading-6">{event.summary}</p>
            <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
              {event.actorName ? `${event.actorName} · ` : ""}
              {event.channel ? `${event.channel} · ` : ""}
              {event.conversationSubject}
            </p>
          </article>
        ))}
      </div>
    </aside>
  );
}
