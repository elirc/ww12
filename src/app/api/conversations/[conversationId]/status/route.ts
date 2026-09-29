/**
 * What this file does: Applies validated status transitions to a conversation.
 * What calls it: src/hooks/useConversationActions.ts.
 * What it calls: withAuth.ts, conversationSchemas.ts, and conversationService.ts.
 * Junior pitfall: Status changes look simple in the UI, but backend transition rules are where silent workflow corruption happens.
 */
import { conversationService } from "@/services/conversationService";
import { parseJsonBody } from "@/lib/http/request";
import { ok } from "@/lib/http/responses";
import { withAuth } from "@/lib/middleware/withAuth";
import { conversationIdParamsSchema, updateConversationStatusSchema } from "@/lib/validation/conversationSchemas";

export const POST = withAuth(async (request, context, session) => {
  const params = conversationIdParamsSchema.parse(await context.params);
  const body = await parseJsonBody(request, updateConversationStatusSchema);
  const result = await conversationService.transitionConversationStatus(session, {
    conversationId: params.conversationId,
    ...body,
  });

  return ok(result);
});
