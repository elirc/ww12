/**
 * What this file does: Reassigns a conversation between humans and bots with an explicit handoff reason.
 * What calls it: src/hooks/useConversationActions.ts.
 * What it calls: withAuth.ts, conversationSchemas.ts, and conversationService.ts.
 * Junior pitfall: Assignment changes need a reason because otherwise later reviewers cannot reconstruct why automation or a human took over.
 */
import { conversationService } from "@/services/conversationService";
import { parseJsonBody } from "@/lib/http/request";
import { ok } from "@/lib/http/responses";
import { withAuth } from "@/lib/middleware/withAuth";
import { assignConversationSchema, conversationIdParamsSchema } from "@/lib/validation/conversationSchemas";

export const POST = withAuth(async (request, context, session) => {
  const params = conversationIdParamsSchema.parse(await context.params);
  const body = await parseJsonBody(request, assignConversationSchema);
  const result = await conversationService.assignConversation(session, {
    conversationId: params.conversationId,
    ...body,
  });

  return ok(result);
});
