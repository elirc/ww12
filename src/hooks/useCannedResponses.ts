"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchJson } from "@/hooks/api-client";
import type { CannedResponseSummary } from "@/types/domain";

export function useCannedResponses() {
  return useQuery({
    queryKey: ["canned-responses"],
    queryFn: async () => {
      const result = await fetchJson<{ cannedResponses: CannedResponseSummary[] }>("/api/canned-responses");
      return result.cannedResponses;
    },
  });
}
