"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/hooks/api-client";
import type { ConversationStatus } from "@/types/domain";

export function useConversationActions(conversationId: string | null, contactId: string | null) {
  const queryClient = useQueryClient();

  async function invalidate() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["inbox"] }),
      queryClient.invalidateQueries({ queryKey: ["conversation", conversationId] }),
      queryClient.invalidateQueries({ queryKey: ["contact-timeline", contactId] }),
    ]);
  }

  const postReply = useMutation({
    mutationFn: (input: { body: string; channel: "EMAIL" | "CHAT" | "SMS" | "SOCIAL" }) =>
      fetchJson(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  });

  const addNote = useMutation({
    mutationFn: (input: { body: string }) =>
      fetchJson(`/api/conversations/${conversationId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  });

  const assignConversation = useMutation({
    mutationFn: (input: { assigneeId: string; reason: string }) =>
      fetchJson(`/api/conversations/${conversationId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  });

  const updateStatus = useMutation({
    mutationFn: (input: { status: ConversationStatus }) =>
      fetchJson(`/api/conversations/${conversationId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  });

  return {
    postReply,
    addNote,
    assignConversation,
    updateStatus,
  };
}
