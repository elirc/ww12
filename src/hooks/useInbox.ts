"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/hooks/api-client";
import type { InboxConversation } from "@/types/domain";

export function useInbox(filters: { status?: string; channel?: string; assignee?: string }) {
  const searchParams = new URLSearchParams();

  if (filters.status) {
    searchParams.set("status", filters.status);
  }

  if (filters.channel) {
    searchParams.set("channel", filters.channel);
  }

  if (filters.assignee) {
    searchParams.set("assignee", filters.assignee);
  }

  return useQuery({
    queryKey: ["inbox", filters],
    queryFn: async () => {
      const result = await fetchJson<{ conversations: InboxConversation[] }>(
        `/api/inbox${searchParams.toString() ? `?${searchParams}` : ""}`,
      );
      return result.conversations;
    },
  });
}
