/**
 * What this file does: Encapsulates all conversation-thread persistence, including inbox reads and state-changing writes.
 * What calls it: inboxService.ts and conversationService.ts.
 * What it calls: Prisma through the shared db client.
 * Junior pitfall: Treating a conversation id as sufficient authorization is the easiest way to leak an entire support thread across tenants.
 */
import type { DbClient } from "@/repositories/base";
import { prisma } from "@/lib/db";

function db(client?: DbClient) {
  return client ?? prisma;
}

export const conversationRepository = {
  listInbox(
    organizationId: string,
    filters: { status?: string; channel?: string; assignee?: string },
    client?: DbClient,
  ) {
    return db(client).conversation.findMany({
      where: {
        // Tenant scoping: the inbox is the most sensitive aggregate read in the product, so org scoping is non-negotiable here.
        organizationId,
        ...(filters.status ? { status: filters.status as never } : {}),
        ...(filters.channel ? { openedViaChannel: filters.channel as never } : {}),
        ...(filters.assignee ? { assignedToUserId: filters.assignee } : {}),
      },
      orderBy: [{ updatedAt: "desc" }, { priority: "desc" }],
      include: {
        contact: true,
        assignedToUser: {
          select: {
            id: true,
            name: true,
            organizationRole: true,
          },
        },
        channelLinks: {
          where: {
            // Tenant scoping: linked identities still belong to the same organization even though they hang off an org-scoped conversation.
            organizationId,
          },
          select: { channel: true },
        },
      },
    });
  },

  findById(organizationId: string, conversationId: string, client?: DbClient) {
    return db(client).conversation.findFirst({
      where: {
        id: conversationId,
        // Tenant scoping: guessed or leaked conversation ids should still be harmless outside their tenant.
        organizationId,
      },
      include: {
        contact: {
          include: {
            identities: {
              where: {
                // Tenant scoping: contact identities are org-owned, so keep the filter even inside an org-scoped contact.
                organizationId,
              },
              orderBy: [{ isPrimary: "desc" }, { channel: "asc" }],
            },
          },
        },
        assignedToUser: {
          select: {
            id: true,
            name: true,
            organizationRole: true,
          },
        },
        channelLinks: {
          where: {
            // Tenant scoping: conversation identity links are tenant-owned joins.
            organizationId,
          },
          include: {
            contactIdentity: true,
          },
        },
        messages: {
          where: {
            // Tenant scoping: full message history must never rely solely on the parent relation.
            organizationId,
          },
          orderBy: { sentAt: "asc" },
          include: {
            authorUser: {
              select: { name: true },
            },
          },
        },
        notes: {
          where: {
            // Tenant scoping: internal notes are sensitive and must remain org-bound.
            organizationId,
          },
          orderBy: { createdAt: "asc" },
          include: {
            authorUser: {
              select: { name: true },
            },
          },
        },
        assignmentEvents: {
          where: {
            // Tenant scoping: assignment history is tenant-owned operational data.
            organizationId,
          },
          orderBy: { createdAt: "asc" },
          include: {
            changedByUser: {
              select: { name: true },
            },
          },
        },
      },
    });
  },

  createMessage(
    input: {
      organizationId: string;
      conversationId: string;
      contactId: string;
      authorUserId: string;
      authorKind: "AGENT" | "BOT";
      direction: "OUTBOUND";
      channel: "EMAIL" | "CHAT" | "SMS" | "SOCIAL";
      body: string;
    },
    client?: DbClient,
  ) {
    return db(client).conversationMessage.create({
      data: input,
    });
  },

  createNote(
    input: {
      organizationId: string;
      conversationId: string;
      authorUserId: string;
      body: string;
    },
    client?: DbClient,
  ) {
    return db(client).internalNote.create({
      data: input,
    });
  },

  updateConversation(
    organizationId: string,
    conversationId: string,
    data: {
      status?: "OPEN" | "PENDING" | "RESOLVED" | "CLOSED";
      assignedToUserId?: string | null;
      lastOutboundAt?: Date | null;
      firstResponseDueAt?: Date | null;
      nextResponseDueAt?: Date | null;
      firstResponseSentAt?: Date | null;
      lastMessagePreview?: string | null;
    },
    client?: DbClient,
  ) {
    return db(client).conversation.updateMany({
      where: {
        id: conversationId,
        // Tenant scoping: all writes must carry org filters or a leaked id can mutate another tenant's thread.
        organizationId,
      },
      data,
    });
  },

  createAssignmentEvent(
    input: {
      organizationId: string;
      conversationId: string;
      fromAssigneeId: string | null;
      toAssigneeId: string | null;
      changedByUserId: string;
      reason: string;
    },
    client?: DbClient,
  ) {
    return db(client).conversationAssignmentEvent.create({
      data: input,
    });
  },
};
