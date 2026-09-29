"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/hooks/api-client";
import type { ContactTimelineView } from "@/types/domain";

export function useContactTimeline(contactId: string | null) {
  return useQuery({
    queryKey: ["contact-timeline", contactId],
    enabled: Boolean(contactId),
    queryFn: async () => {
      const result = await fetchJson<ContactTimelineView>(`/api/contacts/${contactId}/timeline`);
      return result;
    },
  });
}
