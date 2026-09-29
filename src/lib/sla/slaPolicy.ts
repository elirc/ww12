/**
 * What this file does: Computes the active SLA deadline and derived health state for a conversation.
 * What calls it: inboxService.ts and conversationService.ts when shaping read models.
 * What it calls: date-fns only.
 * Junior pitfall: Hard-coding SLA colors in the UI means every query has to rediscover the same business rule and inevitably diverges.
 */
import { differenceInMinutes } from "date-fns";
import type { SlaState } from "@/types/domain";

export function getActiveDueAt(firstResponseDueAt: Date | null, nextResponseDueAt: Date | null) {
  return firstResponseDueAt ?? nextResponseDueAt;
}

export function getSlaState({
  status,
  firstResponseDueAt,
  nextResponseDueAt,
}: {
  status: string;
  firstResponseDueAt: Date | null;
  nextResponseDueAt: Date | null;
}): SlaState {
  const activeDueAt = getActiveDueAt(firstResponseDueAt, nextResponseDueAt);

  if (status === "RESOLVED" || status === "CLOSED" || !activeDueAt) {
    return "PAUSED";
  }

  const minutesUntilDue = differenceInMinutes(activeDueAt, new Date());

  if (minutesUntilDue < 0) {
    return "BREACHED";
  }

  if (minutesUntilDue <= 15) {
    return "AT_RISK";
  }

  return "ON_TRACK";
}
