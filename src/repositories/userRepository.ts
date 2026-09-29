/**
 * What this file does: Owns database reads for users involved in auth and assignment workflows.
 * What calls it: authService.ts and conversationService.ts.
 * What it calls: Prisma through the shared db client.
 * Junior pitfall: Looking up assignees by id without an organization filter is a direct cross-tenant privilege escalation bug.
 */
import type { DbClient } from "@/repositories/base";
import { prisma } from "@/lib/db";

function db(client?: DbClient) {
  return client ?? prisma;
}

export const userRepository = {
  findActiveByEmail(email: string, client?: DbClient) {
    return db(client).user.findFirst({
      where: {
        email,
        isActive: true,
      },
    });
  },

  findAssignableById(organizationId: string, userId: string, client?: DbClient) {
    return db(client).user.findFirst({
      where: {
        id: userId,
        // Tenant scoping: user ids are globally unique, but assignments must never reach outside the acting organization.
        organizationId,
        isActive: true,
        organizationRole: {
          in: ["ORG_ADMIN", "SUPPORT_LEAD", "AGENT", "BOT"],
        },
      },
    });
  },

  listAssignableUsers(organizationId: string, client?: DbClient) {
    return db(client).user.findMany({
      where: {
        // Tenant scoping: assignment dropdowns are organization-owned data and must exclude every other tenant.
        organizationId,
        isActive: true,
        organizationRole: {
          in: ["ORG_ADMIN", "SUPPORT_LEAD", "AGENT", "BOT"],
        },
      },
      orderBy: [{ organizationRole: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        organizationRole: true,
      },
    });
  },
};
