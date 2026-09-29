"use client";

import { useDeferredValue } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/hooks/api-client";
import type { ConversationDetail } from "@/types/domain";

export function useConversationDetail(conversationId: string | null) {
  const deferredConversationId = useDeferredValue(conversationId);

  return useQuery({
    queryKey: ["conversation", deferredConversationId],
    enabled: Boolean(deferredConversationId),
    queryFn: async () => {
      const result = await fetchJson<{ conversation: ConversationDetail }>(
        `/api/conversations/${deferredConversationId}`,
      );
      return result.conversation;
    },
  });
}
