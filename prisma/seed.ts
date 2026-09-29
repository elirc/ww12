import { PrismaClient } from "@prisma/client";
import { hashSync } from "bcryptjs";
import { addMinutes, subHours } from "date-fns";

const prisma = new PrismaClient();

async function main() {
  await prisma.auditLog.deleteMany();
  await prisma.conversationAssignmentEvent.deleteMany();
  await prisma.internalNote.deleteMany();
  await prisma.conversationMessage.deleteMany();
  await prisma.conversationIdentity.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.contactIdentity.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.cannedResponse.deleteMany();
  await prisma.channelSlaPolicy.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  const passwordHash = hashSync("password123", 12);

  const acme = await prisma.organization.create({
    data: {
      name: "Acme Support",
      slug: "acme-support",
      slaPolicies: {
        create: [
          { channel: "EMAIL", firstResponseMinutes: 60, nextResponseMinutes: 240 },
          { channel: "CHAT", firstResponseMinutes: 10, nextResponseMinutes: 30 },
          { channel: "SMS", firstResponseMinutes: 20, nextResponseMinutes: 60 },
          { channel: "SOCIAL", firstResponseMinutes: 30, nextResponseMinutes: 120 },
        ],
      },
    },
  });

  const beta = await prisma.organization.create({
    data: {
      name: "Beta Logistics",
      slug: "beta-logistics",
      slaPolicies: {
        create: [
          { channel: "EMAIL", firstResponseMinutes: 45, nextResponseMinutes: 120 },
          { channel: "CHAT", firstResponseMinutes: 8, nextResponseMinutes: 25 },
        ],
      },
    },
  });

  const users = await Promise.all([
    prisma.user.create({
      data: {
        organizationId: acme.id,
        email: "admin@acme.test",
        name: "Ava Admin",
        passwordHash,
        organizationRole: "ORG_ADMIN",
      },
    }),
    prisma.user.create({
      data: {
        organizationId: acme.id,
        email: "lead@acme.test",
        name: "Lena Lead",
        passwordHash,
        organizationRole: "SUPPORT_LEAD",
      },
    }),
    prisma.user.create({
      data: {
        organizationId: acme.id,
        email: "agent@acme.test",
        name: "Owen Agent",
        passwordHash,
        organizationRole: "AGENT",
      },
    }),
    prisma.user.create({
      data: {
        organizationId: acme.id,
        email: "viewer@acme.test",
        name: "Vera Viewer",
        passwordHash,
        organizationRole: "VIEWER",
      },
    }),
    prisma.user.create({
      data: {
        organizationId: acme.id,
        email: "bot@acme.test",
        name: "Resolution Bot",
        passwordHash,
        organizationRole: "BOT",
      },
    }),
    prisma.user.create({
      data: {
        organizationId: beta.id,
        email: "agent@beta.test",
        name: "Bianca Beta",
        passwordHash,
        organizationRole: "AGENT",
      },
    }),
  ]);

  const lead = users[1]!;
  const agent = users[2]!;
  const bot = users[4]!;
  const betaAgent = users[5]!;

  const maya = await prisma.contact.create({
    data: {
      organizationId: acme.id,
      fullName: "Maya Patel",
      company: "Northstar Retail",
      email: "maya@northstar.example",
      phone: "+1-555-0101",
      timezone: "America/Chicago",
      tags: ["vip", "renewal-risk"],
      identities: {
        create: [
          {
            organizationId: acme.id,
            channel: "EMAIL",
            externalId: "maya@northstar.example",
            label: "maya@northstar.example",
            isPrimary: true,
          },
          {
            organizationId: acme.id,
            channel: "SMS",
            externalId: "+1-555-0101",
            label: "+1-555-0101",
          },
          {
            organizationId: acme.id,
            channel: "SOCIAL",
            externalId: "@mayapatel",
            label: "@mayapatel",
          },
        ],
      },
    },
    include: { identities: true },
  });

  const jordan = await prisma.contact.create({
    data: {
      organizationId: acme.id,
      fullName: "Jordan Lee",
      company: "Runway Coffee",
      email: "jordan@runway.example",
      phone: "+1-555-0202",
      timezone: "America/Los_Angeles",
      tags: ["new-logo"],
      identities: {
        create: [
          {
            organizationId: acme.id,
            channel: "CHAT",
            externalId: "chat:jordan-runway",
            label: "Website chat",
            isPrimary: true,
          },
        ],
      },
    },
    include: { identities: true },
  });

  const betaContact = await prisma.contact.create({
    data: {
      organizationId: beta.id,
      fullName: "Priya Chen",
      company: "Beta Customer",
      email: "priya@beta.example",
      tags: ["separate-tenant"],
      identities: {
        create: [
          {
            organizationId: beta.id,
            channel: "EMAIL",
            externalId: "priya@beta.example",
            label: "priya@beta.example",
            isPrimary: true,
          },
        ],
      },
    },
    include: { identities: true },
  });

  const now = new Date();

  const renewalConversation = await prisma.conversation.create({
    data: {
      organizationId: acme.id,
      contactId: maya.id,
      subject: "Contract renewal invoice still shows the old seat count",
      status: "OPEN",
      priority: "HIGH",
      openedViaChannel: "EMAIL",
      assignedToUserId: agent.id,
      lastInboundAt: subHours(now, 1),
      firstResponseDueAt: addMinutes(subHours(now, 1), 60),
      lastMessagePreview: "Can someone fix this before finance signs off?",
      channelLinks: {
        create: [
          {
            organizationId: acme.id,
            contactIdentityId: maya.identities.find((identity) => identity.channel === "EMAIL")!.id,
            channel: "EMAIL",
            isPrimary: true,
          },
          {
            organizationId: acme.id,
            contactIdentityId: maya.identities.find((identity) => identity.channel === "SMS")!.id,
            channel: "SMS",
          },
        ],
      },
      messages: {
        create: [
          {
            organizationId: acme.id,
            contactId: maya.id,
            contactIdentityId: maya.identities.find((identity) => identity.channel === "EMAIL")!.id,
            authorKind: "CONTACT",
            direction: "INBOUND",
            channel: "EMAIL",
            body: "Our renewal invoice still lists 82 seats, but we downsized to 54 last month.",
            sentAt: subHours(now, 3),
          },
          {
            organizationId: acme.id,
            authorUserId: bot.id,
            authorKind: "BOT",
            direction: "OUTBOUND",
            channel: "EMAIL",
            body: "I found your account and routed this to billing support.",
            sentAt: subHours(now, 2),
          },
          {
            organizationId: acme.id,
            contactId: maya.id,
            contactIdentityId: maya.identities.find((identity) => identity.channel === "SMS")!.id,
            authorKind: "CONTACT",
            direction: "INBOUND",
            channel: "SMS",
            body: "Can someone fix this before finance signs off?",
            sentAt: subHours(now, 1),
          },
        ],
      },
      notes: {
        create: [
          {
            organizationId: acme.id,
            authorUserId: lead.id,
            body: "Billing mismatch likely came from the failed Salesforce sync during last week's migration.",
          },
        ],
      },
      assignmentEvents: {
        create: [
          {
            organizationId: acme.id,
            changedByUserId: lead.id,
            toAssigneeId: bot.id,
            reason: "Bot acknowledged the request while triage was offline.",
          },
          {
            organizationId: acme.id,
            changedByUserId: lead.id,
            fromAssigneeId: bot.id,
            toAssigneeId: agent.id,
            reason: "Escalated to a billing-capable human before SLA breach.",
          },
        ],
      },
    },
  });

  await prisma.auditLog.createMany({
    data: [
      {
        organizationId: acme.id,
        actorUserId: lead.id,
        entityType: "conversation",
        entityId: renewalConversation.id,
        action: "seed.assignment",
        details: { reason: "Demo handoff chain" },
      },
      {
        organizationId: acme.id,
        actorUserId: agent.id,
        entityType: "conversation",
        entityId: renewalConversation.id,
        action: "seed.sla",
        details: { status: "OPEN" },
      },
    ],
  });

  await prisma.conversation.create({
    data: {
      organizationId: acme.id,
      contactId: jordan.id,
      subject: "Embedded chat widget is not loading on checkout",
      status: "PENDING",
      priority: "URGENT",
      openedViaChannel: "CHAT",
      assignedToUserId: bot.id,
      lastInboundAt: subHours(now, 4),
      lastOutboundAt: subHours(now, 3),
      firstResponseSentAt: subHours(now, 3),
      nextResponseDueAt: addMinutes(subHours(now, 4), 30),
      lastMessagePreview: "Bot requested a console screenshot for the failing widget.",
      channelLinks: {
        create: [
          {
            organizationId: acme.id,
            contactIdentityId: jordan.identities[0].id,
            channel: "CHAT",
            isPrimary: true,
          },
        ],
      },
      messages: {
        create: [
          {
            organizationId: acme.id,
            contactId: jordan.id,
            contactIdentityId: jordan.identities[0].id,
            authorKind: "CONTACT",
            direction: "INBOUND",
            channel: "CHAT",
            body: "The widget fails to boot for Safari customers on our checkout page.",
            sentAt: subHours(now, 4),
          },
          {
            organizationId: acme.id,
            authorUserId: bot.id,
            authorKind: "BOT",
            direction: "OUTBOUND",
            channel: "CHAT",
            body: "I can help gather diagnostics. Can you share a screenshot of the console?",
            sentAt: subHours(now, 3),
          },
        ],
      },
    },
  });

  await prisma.conversation.create({
    data: {
      organizationId: beta.id,
      contactId: betaContact.id,
      subject: "Beta tenant thread that must never leak into Acme",
      status: "OPEN",
      priority: "MEDIUM",
      openedViaChannel: "EMAIL",
      assignedToUserId: betaAgent.id,
      lastInboundAt: subHours(now, 2),
      firstResponseDueAt: addMinutes(subHours(now, 2), 45),
      lastMessagePreview: "Separate organization data isolation example.",
      channelLinks: {
        create: [
          {
            organizationId: beta.id,
            contactIdentityId: betaContact.identities[0].id,
            channel: "EMAIL",
            isPrimary: true,
          },
        ],
      },
      messages: {
        create: [
          {
            organizationId: beta.id,
            contactId: betaContact.id,
            contactIdentityId: betaContact.identities[0].id,
            authorKind: "CONTACT",
            direction: "INBOUND",
            channel: "EMAIL",
            body: "Keep this in the Beta tenant.",
            sentAt: subHours(now, 2),
          },
        ],
      },
    },
  });

  await prisma.cannedResponse.createMany({
    data: [
      {
        organizationId: acme.id,
        authorUserId: lead.id,
        title: "Billing sync acknowledgement",
        body: "Thanks for flagging this. I’m checking the seat-sync audit trail and will confirm the corrected invoice shortly.",
        channel: "EMAIL",
        visibility: "TEAM",
      },
      {
        organizationId: acme.id,
        authorUserId: agent.id,
        title: "Need screenshot",
        body: "Please send a screenshot of the browser console so we can see the failing request.",
        channel: "CHAT",
        visibility: "PERSONAL",
      },
    ],
  });

  console.log("Seed complete. Demo logins:");
  console.log("admin@acme.test / password123");
  console.log("lead@acme.test / password123");
  console.log("agent@acme.test / password123");
  console.log("viewer@acme.test / password123");
  console.log("bot@acme.test / password123");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
