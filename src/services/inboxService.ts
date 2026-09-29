/**
 * What this file does: Shapes conversation rows into an inbox-friendly read model.
 * What calls it: src/app/api/inbox/route.ts.
 * What it calls: permissions.ts, conversationRepository.ts, and slaPolicy.ts.
 * Junior pitfall: Dumping raw ORM results straight to the client leaks internal columns and forces UI code to rediscover backend rules.
 */
import type { SessionUser } from "@/types/domain";
import { assertPermission } from "@/lib/auth/permissions";
import { getActiveDueAt, getSlaState } from "@/lib/sla/slaPolicy";
import { conversationRepository } from "@/repositories/conversationRepository";

export const inboxService = {
  async listInbox(
    session: SessionUser,
    filters: { status?: string; channel?: string; assignee?: string },
  ) {
    assertPermission(session, "inbox:view");

    const conversations = await conversationRepository.listInbox(session.organizationId, filters);

    return conversations.map((conversation) => ({
      id: conversation.id,
      subject: conversation.subject,
      status: conversation.status,
      priority: conversation.priority,
      openedViaChannel: conversation.openedViaChannel,
      lastActivityAt: conversation.updatedAt.toISOString(),
      lastMessagePreview: conversation.lastMessagePreview,
      activeDueAt:
        getActiveDueAt(conversation.firstResponseDueAt, conversation.nextResponseDueAt)?.toISOString() ?? null,
      slaState: getSlaState({
        status: conversation.status,
        firstResponseDueAt: conversation.firstResponseDueAt,
        nextResponseDueAt: conversation.nextResponseDueAt,
      }),
      contact: {
        id: conversation.contact.id,
        fullName: conversation.contact.fullName,
        company: conversation.contact.company,
        email: conversation.contact.email,
        phone: conversation.contact.phone,
        timezone: conversation.contact.timezone,
        tags: conversation.contact.tags,
      },
      assignee: conversation.assignedToUser
        ? {
            id: conversation.assignedToUser.id,
            name: conversation.assignedToUser.name,
            role: conversation.assignedToUser.organizationRole!,
          }
        : null,
      linkedChannels: conversation.channelLinks.map((link) => link.channel),
    }));
  },
};
