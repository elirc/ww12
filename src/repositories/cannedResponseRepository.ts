/**
 * What this file does: Encapsulates canned-response queries and writes.
 * What calls it: cannedResponseService.ts and inbox UI data loaders.
 * What it calls: Prisma through the shared db client.
 * Junior pitfall: Forgetting to include both TEAM and user-owned PERSONAL responses leads to confusing "missing template" bugs that only show up for agents.
 */
import type { DbClient } from "@/repositories/base";
import { prisma } from "@/lib/db";

function db(client?: DbClient) {
  return client ?? prisma;
}

export const cannedResponseRepository = {
  listForUser(organizationId: string, userId: string, client?: DbClient) {
    return db(client).cannedResponse.findMany({
      where: {
        // Tenant scoping: canned responses are organization-owned assets even when visibility is PERSONAL.
        organizationId,
        OR: [{ visibility: "TEAM" }, { visibility: "PERSONAL", authorUserId: userId }],
      },
      orderBy: [{ visibility: "asc" }, { title: "asc" }],
      include: {
        authorUser: {
          select: { name: true },
        },
      },
    });
  },

  create(
    input: {
      organizationId: string;
      authorUserId: string;
      title: string;
      body: string;
      channel: "EMAIL" | "CHAT" | "SMS" | "SOCIAL" | null;
      visibility: "PERSONAL" | "TEAM";
    },
    client?: DbClient,
  ) {
    return db(client).cannedResponse.create({
      data: input,
      include: {
        authorUser: {
          select: { name: true },
        },
      },
    });
  },
};
