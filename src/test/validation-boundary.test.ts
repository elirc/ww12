import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { assignConversationSchema } from "@/lib/validation/conversationSchemas";

describe("validation boundary", () => {
  it("rejects a malformed assignment payload before it reaches business logic", () => {
    // This matters because malformed ids should fail at the edge rather than turning into confusing repository misses or unsafe fallbacks.
    expect(() =>
      assignConversationSchema.parse({
        assigneeId: "not-a-cuid",
        reason: "ok",
      }),
    ).toThrow(ZodError);
  });
});
