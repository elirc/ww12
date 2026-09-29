/**
 * What this file does: Lists and creates canned responses inside the signed-in organization.
 * What calls it: src/hooks/useCannedResponses.ts and future admin tooling.
 * What it calls: withAuth.ts, conversationSchemas.ts, and cannedResponseService.ts.
 * Junior pitfall: Canned responses feel harmless, but team-wide templates are shared content with permission implications.
 */
import { cannedResponseService } from "@/services/cannedResponseService";
import { parseJsonBody } from "@/lib/http/request";
import { ok } from "@/lib/http/responses";
import { withAuth } from "@/lib/middleware/withAuth";
import { createCannedResponseSchema } from "@/lib/validation/conversationSchemas";

export const GET = withAuth(async (_request, _context, session) => {
  const cannedResponses = await cannedResponseService.list(session);
  return ok({ cannedResponses });
});

export const POST = withAuth(async (request, _context, session) => {
  const body = await parseJsonBody(request, createCannedResponseSchema);
  const cannedResponse = await cannedResponseService.create(session, body);
  return ok({ cannedResponse }, 201);
});
