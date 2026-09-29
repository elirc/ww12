/**
 * What this file does: Owns conversation-detail reads plus reply, note, assignment, and status-transition business rules.
 * What calls it: Conversation API routes under src/app/api/conversations.
 * What it calls: permissions.ts, repositories, Prisma transactions, and SLA helpers.
 * Junior pitfall: Mixing read shaping and mutation rules into route handlers is how you end up with inconsistent workflows between endpoints.
 */
import { prisma } from "@/lib/db";
import { assertPermission } from "@/lib/auth/permissions";
import { badRequest, notFound } from "@/lib/http/errors";
import { getActiveDueAt, getSlaState } from "@/lib/sla/slaPolicy";
import { auditRepository } from "@/repositories/auditRepository";
import { conversationRepository } from "@/repositories/conversationRepository";
import { userRepository } from "@/repositories/userRepository";
import type { ConversationStatus, SessionUser } from "@/types/domain";

const allowedStatusTransitions: Record<ConversationStatus, ConversationStatus[]> = {
  OPEN: ["PENDING", "RESOLVED", "CLOSED"],
  PENDING: ["OPEN", "RESOLVED", "CLOSED"],
  RESOLVED: ["OPEN", "CLOSED"],
  CLOSED: [],
};

function mapConversationDetail(
  conversation: NonNullable<Awaited<ReturnType<typeof conversationRepository.findById>>>,
  assignableUsers: Awaited<ReturnType<typeof userRepository.listAssignableUsers>>,
) {
  return {
    id: conversation.id,
    subject: conversation.subject,
    status: conversation.status,
    priority: conversation.priority,
    openedViaChannel: conversation.openedViaChannel,
    firstResponseDueAt: conversation.firstResponseDueAt?.toISOString() ?? null,
    nextResponseDueAt: conversation.nextResponseDueAt?.toISOString() ?? null,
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
    linkedIdentities: conversation.channelLinks.map((link) => ({
      id: link.contactIdentity.id,
      channel: link.contactIdentity.channel,
      label: link.contactIdentity.label,
      isPrimary: link.isPrimary,
    })),
    messages: conversation.messages.map((message) => ({
      id: message.id,
      channel: message.channel,
      direction: message.direction,
      authorKind: message.authorKind,
      body: message.body,
      sentAt: message.sentAt.toISOString(),
      authorName: message.authorUser?.name ?? null,
    })),
    notes: conversation.notes.map((note) => ({
      id: note.id,
      body: note.body,
      createdAt: note.createdAt.toISOString(),
      authorName: note.authorUser.name,
    })),
    assignmentHistory: conversation.assignmentEvents.map((event) => ({
      id: event.id,
      reason: event.reason,
      createdAt: event.createdAt.toISOString(),
      changedByName: event.changedByUser.name,
      fromAssigneeName: null,
      toAssigneeName: null,
    })),
    assignableUsers: assignableUsers.map((user) => ({
      id: user.id,
      name: user.name,
      role: user.organizationRole!,
    })),
  };
}

export const conversationService = {
  async getConversationDetail(session: SessionUser, conversationId: string) {
    assertPermission(session, "inbox:view");

    const [conversation, assignableUsers] = await Promise.all([
      conversationRepository.findById(session.organizationId, conversationId),
      userRepository.listAssignableUsers(session.organizationId),
    ]);

    if (!conversation) {
      throw notFound("Conversation not found in your organization.");
    }

    return mapConversationDetail(conversation, assignableUsers);
  },

  async postReply(
    session: SessionUser,
    input: { conversationId: string; body: string; channel: "EMAIL" | "CHAT" | "SMS" | "SOCIAL" },
  ) {
    assertPermission(session, "conversation:reply");

    return prisma.$transaction(async (tx) => {
      const conversation = await conversationRepository.findById(session.organizationId, input.conversationId, tx);

      if (!conversation) {
        throw notFound("Conversation not found in your organization.");
      }

      if (conversation.status === "CLOSED") {
        throw badRequest("Closed conversations cannot receive new replies.");
      }

      const now = new Date();

      await conversationRepository.createMessage(
        {
          organizationId: session.organizationId,
          conversationId: conversation.id,
          contactId: conversation.contactId,
          authorUserId: session.userId,
          authorKind: session.organizationRole === "BOT" ? "BOT" : "AGENT",
          direction: "OUTBOUND",
          channel: input.channel,
          body: input.body,
        },
        tx,
      );

      await conversationRepository.updateConversation(
        session.organizationId,
        conversation.id,
        {
          lastOutboundAt: now,
          firstResponseSentAt: conversation.firstResponseSentAt ?? now,
          firstResponseDueAt: null,
          nextResponseDueAt: null,
          lastMessagePreview: input.body.slice(0, 160),
        },
        tx,
      );

      await auditRepository.create(
        {
          organizationId: session.organizationId,
          actorUserId: session.userId,
          entityType: "conversation",
          entityId: conversation.id,
          action: "conversation.reply_posted",
          details: { channel: input.channel },
        },
        tx,
      );

      // ⚠️ SENIOR NOTE: Reply writes and the conversation denormalized summary update happen in one transaction so the inbox never shows stale preview text.
      return { success: true };
    });
  },

  async addNote(session: SessionUser, input: { conversationId: string; body: string }) {
    assertPermission(session, "conversation:note");

    return prisma.$transaction(async (tx) => {
      const conversation = await conversationRepository.findById(session.organizationId, input.conversationId, tx);

      if (!conversation) {
        throw notFound("Conversation not found in your organization.");
      }

      await conversationRepository.createNote(
        {
          organizationId: session.organizationId,
          conversationId: conversation.id,
          authorUserId: session.userId,
          body: input.body,
        },
        tx,
      );

      await auditRepository.create(
        {
          organizationId: session.organizationId,
          actorUserId: session.userId,
          entityType: "conversation",
          entityId: conversation.id,
          action: "conversation.note_added",
          details: { noteLength: input.body.length },
        },
        tx,
      );

      return { success: true };
    });
  },

  async assignConversation(session: SessionUser, input: { conversationId: string; assigneeId: string; reason: string }) {
    assertPermission(session, "conversation:assign");

    return prisma.$transaction(async (tx) => {
      const [conversation, assignee] = await Promise.all([
        conversationRepository.findById(session.organizationId, input.conversationId, tx),
        userRepository.findAssignableById(session.organizationId, input.assigneeId, tx),
      ]);

      if (!conversation) {
        throw notFound("Conversation not found in your organization.");
      }

      if (!assignee || !assignee.organizationRole) {
        throw badRequest("The chosen assignee is not available in this organization.");
      }

      await conversationRepository.updateConversation(
        session.organizationId,
        conversation.id,
        {
          assignedToUserId: assignee.id,
        },
        tx,
      );

      await conversationRepository.createAssignmentEvent(
        {
          organizationId: session.organizationId,
          conversationId: conversation.id,
          fromAssigneeId: conversation.assignedToUserId ?? null,
          toAssigneeId: assignee.id,
          changedByUserId: session.userId,
          reason: input.reason,
        },
        tx,
      );

      await auditRepository.create(
        {
          organizationId: session.organizationId,
          actorUserId: session.userId,
          entityType: "conversation",
          entityId: conversation.id,
          action: "conversation.reassigned",
          details: { from: conversation.assignedToUserId, to: assignee.id },
        },
        tx,
      );

      return { success: true };
    });
  },

  async transitionConversationStatus(
    session: SessionUser,
    input: { conversationId: string; status: ConversationStatus },
  ) {
    assertPermission(session, "conversation:status");

    return prisma.$transaction(async (tx) => {
      const conversation = await conversationRepository.findById(session.organizationId, input.conversationId, tx);

      if (!conversation) {
        throw notFound("Conversation not found in your organization.");
      }

      if (!allowedStatusTransitions[conversation.status].includes(input.status)) {
        throw badRequest(`Cannot move a ${conversation.status} conversation to ${input.status}.`);
      }

      const updateResult = await conversationRepository.updateConversation(
        session.organizationId,
        conversation.id,
        {
          status: input.status,
          nextResponseDueAt:
            input.status === "RESOLVED" || input.status === "CLOSED" ? null : conversation.nextResponseDueAt,
          firstResponseDueAt:
            input.status === "RESOLVED" || input.status === "CLOSED" ? null : conversation.firstResponseDueAt,
        },
        tx,
      );

      if (updateResult.count !== 1) {
        throw notFound("Conversation could not be updated.");
      }

      await auditRepository.create(
        {
          organizationId: session.organizationId,
          actorUserId: session.userId,
          entityType: "conversation",
          entityId: conversation.id,
          action: "conversation.status_changed",
          details: { from: conversation.status, to: input.status },
        },
        tx,
      );

      return { success: true };
    });
  },

  allowedStatusTransitions,
};
