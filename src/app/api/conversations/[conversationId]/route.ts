/**
 * What this file does: Returns the full read model for a single canonical conversation record.
 * What calls it: src/hooks/useConversationDetail.ts.
 * What it calls: withAuth.ts, conversationSchemas.ts, and conversationService.ts.
 * Junior pitfall: Rehydrating detail state by stitching together multiple client requests would make the teaching flow much harder to follow.
 */
import { conversationService } from "@/services/conversationService";
import { ok } from "@/lib/http/responses";
import { withAuth } from "@/lib/middleware/withAuth";
import { conversationIdParamsSchema } from "@/lib/validation/conversationSchemas";

export const GET = withAuth(async (_request, context, session) => {
  const params = conversationIdParamsSchema.parse(await context.params);
  const conversation = await conversationService.getConversationDetail(session, params.conversationId);

  return ok({ conversation });
});
