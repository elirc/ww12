/**
 * What this file does: Builds the cross-channel contact timeline read model.
 * What calls it: src/app/api/contacts/[contactId]/timeline/route.ts.
 * What it calls: permissions.ts and contactRepository.ts.
 * Junior pitfall: A timeline is not just a pretty list; it is where agents decide how to respond, so ordering and actor attribution matter a lot.
 */
import type { ContactTimelineEvent, SessionUser } from "@/types/domain";
import { assertPermission } from "@/lib/auth/permissions";
import { notFound } from "@/lib/http/errors";
import { contactRepository } from "@/repositories/contactRepository";

export const contactService = {
  async getTimeline(session: SessionUser, contactId: string) {
    assertPermission(session, "contact:viewTimeline");

    const contact = await contactRepository.findTimeline(session.organizationId, contactId);

    if (!contact) {
      throw notFound("Contact not found in your organization.");
    }

    const events: ContactTimelineEvent[] = [];

    for (const conversation of contact.conversations) {
      for (const message of conversation.messages) {
        events.push({
          id: message.id,
          occurredAt: message.sentAt.toISOString(),
          type: "MESSAGE",
          channel: message.channel,
          summary: message.body,
          conversationId: conversation.id,
          conversationSubject: conversation.subject,
          actorName: message.authorUser?.name ?? null,
        });
      }

      for (const note of conversation.notes) {
        events.push({
          id: note.id,
          occurredAt: note.createdAt.toISOString(),
          type: "NOTE",
          channel: null,
          summary: note.body,
          conversationId: conversation.id,
          conversationSubject: conversation.subject,
          actorName: note.authorUser.name,
        });
      }

      for (const assignment of conversation.assignmentEvents) {
        events.push({
          id: assignment.id,
          occurredAt: assignment.createdAt.toISOString(),
          type: "ASSIGNMENT",
          channel: null,
          summary: assignment.reason,
          conversationId: conversation.id,
          conversationSubject: conversation.subject,
          actorName: assignment.changedByUser.name,
        });
      }
    }

    events.sort((left, right) => right.occurredAt.localeCompare(left.occurredAt));

    return {
      contact: {
        id: contact.id,
        fullName: contact.fullName,
        company: contact.company,
        email: contact.email,
        phone: contact.phone,
        timezone: contact.timezone,
        tags: contact.tags,
        identities: contact.identities.map((identity) => ({
          id: identity.id,
          channel: identity.channel,
          label: identity.label,
          isPrimary: identity.isPrimary,
        })),
      },
      events,
    };
  },
};
