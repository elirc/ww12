/**
 * What this file does: Defines the request and query validation boundary for inbox and conversation operations.
 * What calls it: Conversation and inbox route handlers.
 * What it calls: Shared domain enums from src/types/domain.ts.
 * Junior pitfall: Treating query strings as trusted booleans or enums is a classic way to bypass filters and ship unstable routes.
 */
import { z } from "zod";
import { channels, conversationStatuses } from "@/types/domain";

export const inboxFiltersSchema = z.object({
  status: z.enum(conversationStatuses).optional(),
  channel: z.enum(channels).optional(),
  assignee: z.string().min(1).optional(),
});

export const conversationIdParamsSchema = z.object({
  conversationId: z.string().cuid(),
});

export const postReplySchema = z.object({
  body: z.string().trim().min(5).max(4000),
  channel: z.enum(channels),
});

export const postNoteSchema = z.object({
  body: z.string().trim().min(5).max(2000),
});

export const assignConversationSchema = z.object({
  assigneeId: z.string().cuid(),
  reason: z.string().trim().min(5).max(240),
});

export const updateConversationStatusSchema = z.object({
  status: z.enum(conversationStatuses),
});

export const createCannedResponseSchema = z.object({
  title: z.string().trim().min(3).max(80),
  body: z.string().trim().min(10).max(1200),
  channel: z.enum(channels).nullable(),
  visibility: z.enum(["PERSONAL", "TEAM"]),
});
