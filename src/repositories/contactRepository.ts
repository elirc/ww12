/**
 * What this file does: Owns contact and cross-conversation timeline reads.
 * What calls it: contactService.ts and conversationService.ts when hydrating contact data.
 * What it calls: Prisma through the shared db client.
 * Junior pitfall: Contact timelines are high-risk for accidental over-fetching; if you do not scope by contact and organization together, history can leak fast.
 */
import type { DbClient } from "@/repositories/base";
import { prisma } from "@/lib/db";

function db(client?: DbClient) {
  return client ?? prisma;
}

export const contactRepository = {
  findTimeline(organizationId: string, contactId: string, client?: DbClient) {
    return db(client).contact.findFirst({
      where: {
        id: contactId,
        // Tenant scoping: contact ids are not enough because the same route can be reached by any authenticated tenant.
        organizationId,
      },
      include: {
        identities: {
          orderBy: [{ isPrimary: "desc" }, { channel: "asc" }],
        },
        conversations: {
          where: {
            // Tenant scoping: nested conversation fetches must still carry the organization filter to avoid accidental relation widening later.
            organizationId,
          },
          orderBy: { updatedAt: "desc" },
          include: {
            messages: {
              where: {
                // Tenant scoping: message timeline stays org-bound even inside a contact relation.
                organizationId,
              },
              orderBy: { sentAt: "desc" },
              include: {
                authorUser: {
                  select: { name: true },
                },
              },
            },
            notes: {
              where: {
                // Tenant scoping: notes can contain internal-only context, so they stay org-scoped even on nested reads.
                organizationId,
              },
              orderBy: { createdAt: "desc" },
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
              orderBy: { createdAt: "desc" },
              include: {
                changedByUser: {
                  select: { name: true },
                },
              },
            },
          },
        },
      },
    });
  },
};
