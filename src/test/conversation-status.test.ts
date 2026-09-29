import { beforeEach, describe, expect, it, vi } from "vitest";

const findById = vi.fn();
const updateConversation = vi.fn();
const auditCreate = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    $transaction: async (callback: (tx: object) => Promise<unknown>) => callback({}),
  },
}));

vi.mock("@/repositories/conversationRepository", () => ({
  conversationRepository: {
    findById,
    updateConversation,
    createMessage: vi.fn(),
    createNote: vi.fn(),
    createAssignmentEvent: vi.fn(),
    listInbox: vi.fn(),
  },
}));

vi.mock("@/repositories/userRepository", () => ({
  userRepository: {
    listAssignableUsers: vi.fn(),
    findAssignableById: vi.fn(),
  },
}));

vi.mock("@/repositories/auditRepository", () => ({
  auditRepository: {
    create: auditCreate,
  },
}));

describe("conversation status transitions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects an invalid CLOSED -> PENDING transition", async () => {
    // This matters because once a closed thread can silently reopen into the wrong state, SLA and reporting data become untrustworthy fast.
    const { conversationService } = await import("@/services/conversationService");

    findById.mockResolvedValue({
      id: "conv_1",
      organizationId: "org_acme",
      contactId: "contact_1",
      status: "CLOSED",
      nextResponseDueAt: null,
      firstResponseDueAt: null,
    });

    await expect(
      conversationService.transitionConversationStatus(
        {
          userId: "agent_1",
          organizationId: "org_acme",
          email: "agent@acme.test",
          name: "Owen Agent",
          platformRole: "NONE",
          organizationRole: "AGENT",
        },
        {
          conversationId: "conv_1",
          status: "PENDING",
        },
      ),
    ).rejects.toThrow("Cannot move a CLOSED conversation to PENDING.");

    expect(updateConversation).not.toHaveBeenCalled();
    expect(auditCreate).not.toHaveBeenCalled();
  });
});
