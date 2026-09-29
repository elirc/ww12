/**
 * What this file does: Persists audit events for sensitive workflow changes.
 * What calls it: conversationService.ts and cannedResponseService.ts.
 * What it calls: Prisma through the shared db client.
 * Junior pitfall: Writing audit logs outside the surrounding transaction can leave you with "change happened, audit missing" gaps during failures.
 */
import type { DbClient, JsonObject } from "@/repositories/base";
import { prisma } from "@/lib/db";

function db(client?: DbClient) {
  return client ?? prisma;
}

export const auditRepository = {
  create(
    input: {
      organizationId: string;
      actorUserId: string | null;
      entityType: string;
      entityId: string;
      action: string;
      details?: JsonObject;
    },
    client?: DbClient,
  ) {
    return db(client).auditLog.create({
      data: input,
    });
  },
};
