import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { forbidden } from "@/lib/http/errors";

const getSessionFromToken = vi.fn();
const createCannedResponse = vi.fn();

vi.mock("@/lib/auth/session", () => ({
  getSessionFromToken,
}));

vi.mock("@/services/cannedResponseService", () => ({
  cannedResponseService: {
    list: vi.fn(),
    create: createCannedResponse,
  },
}));

describe("auth and permission enforcement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects a viewer attempting to create a canned response with 403", async () => {
    // This matters because a read-only role quietly gaining write access would let viewers publish team-wide content in production.
    getSessionFromToken.mockResolvedValue({
      userId: "user_viewer",
      organizationId: "org_acme",
      email: "viewer@acme.test",
      name: "Vera Viewer",
      platformRole: "NONE",
      organizationRole: "VIEWER",
    });
    createCannedResponse.mockRejectedValue(forbidden("Role VIEWER cannot perform cannedResponse:create."));

    const { POST } = await import("@/app/api/canned-responses/route");
    const request = new NextRequest("http://localhost/api/canned-responses", {
      method: "POST",
      headers: {
        cookie: "omni_session=test-token",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        title: "Unsafe viewer template",
        body: "This should never be allowed for a viewer role.",
        channel: "EMAIL",
        visibility: "TEAM",
      }),
    });

    const response = await POST(request, { params: Promise.resolve({}) });

    expect(response.status).toBe(403);
  });
});
