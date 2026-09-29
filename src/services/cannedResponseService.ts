/**
 * What this file does: Owns canned-response read/write business rules.
 * What calls it: canned-responses API routes.
 * What it calls: permissions.ts, cannedResponseRepository.ts, and auditRepository.ts.
 * Junior pitfall: Letting viewers create team-wide templates turns a harmless read-only role into an org-wide content publisher.
 */
import type { SessionUser } from "@/types/domain";
import { assertPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { auditRepository } from "@/repositories/auditRepository";
import { cannedResponseRepository } from "@/repositories/cannedResponseRepository";

function mapResponse(record: Awaited<ReturnType<typeof cannedResponseRepository.listForUser>>[number]) {
  return {
    id: record.id,
    title: record.title,
    body: record.body,
    channel: record.channel,
    visibility: record.visibility,
    authorName: record.authorUser.name,
  };
}

export const cannedResponseService = {
  async list(session: SessionUser) {
    assertPermission(session, "cannedResponse:view");

    const responses = await cannedResponseRepository.listForUser(session.organizationId, session.userId);
    return responses.map(mapResponse);
  },

  async create(
    session: SessionUser,
    input: {
      title: string;
      body: string;
      channel: "EMAIL" | "CHAT" | "SMS" | "SOCIAL" | null;
      visibility: "PERSONAL" | "TEAM";
    },
  ) {
    assertPermission(session, "cannedResponse:create");

    return prisma.$transaction(async (tx) => {
      const created = await cannedResponseRepository.create(
        {
          organizationId: session.organizationId,
          authorUserId: session.userId,
          ...input,
        },
        tx,
      );

      await auditRepository.create(
        {
          organizationId: session.organizationId,
          actorUserId: session.userId,
          entityType: "canned_response",
          entityId: created.id,
          action: "canned_response.created",
          details: { visibility: created.visibility, channel: created.channel },
        },
        tx,
      );

      return mapResponse(created);
    });
  },
};
