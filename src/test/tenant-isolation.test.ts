import { beforeEach, describe, expect, it, vi } from "vitest";

const findMany = vi.fn();
const findFirst = vi.fn();
const updateMany = vi.fn();
const createMessage = vi.fn();
const createNote = vi.fn();
const createAssignmentEvent = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    conversation: {
      findMany,
      findFirst,
      updateMany,
    },
    conversationMessage: {
      create: createMessage,
    },
    internalNote: {
      create: createNote,
    },
    conversationAssignmentEvent: {
      create: createAssignmentEvent,
    },
  },
}));

describe("tenant isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findMany.mockResolvedValue([]);
  });

  it("scopes inbox queries by organization id", async () => {
    // This matters because a missing tenant filter here would expose another company's support queue in a single request.
    const { conversationRepository } = await import("@/repositories/conversationRepository");

    await conversationRepository.listInbox("org_acme", {});

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: "org_acme",
        }),
      }),
    );
  });
});
